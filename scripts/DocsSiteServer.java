import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

/** Local preview of the Gradle-built site using the JDK source-file launcher. */
class DocsSiteServer {
    private static final String BASE = "/styled-qr-kmp/";
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html; charset=utf-8",
        "css", "text/css; charset=utf-8",
        "js", "text/javascript; charset=utf-8",
        "mjs", "text/javascript; charset=utf-8",
        "svg", "image/svg+xml",
        "png", "image/png",
        "json", "application/json"
    );

    public static void main(String[] args) throws IOException {
        Path root = Path.of(args[0]).toRealPath();
        if (!Files.isRegularFile(root.resolve("index.html"))) {
            throw new IOException("Missing index.html in " + root);
        }
        if (!args[1].matches("[0-9]{1,5}") || Integer.parseInt(args[1]) < 1
                || Integer.parseInt(args[1]) > 65535) {
            throw new IllegalArgumentException("docsPort must be an integer from 1 to 65535.");
        }
        int port = Integer.parseInt(args[1]);
        HttpServer server;
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        } catch (BindException e) {
            if (args.length < 3 || !"automatic".equals(args[2])) {
                throw new IOException("Cannot bind port " + port + ". Choose another port with -PdocsPort.", e);
            }
            // Let the OS select and bind a free port in one operation.
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            System.out.println("Port " + port + " unavailable. Using " + server.getAddress().getPort() + ".");
        }
        server.createContext("/", exchange -> serve(exchange, root));
        server.start();
        String url = "http://127.0.0.1:" + server.getAddress().getPort() + BASE;
        System.out.println("Docs: " + url + "\nBuilder: " + url + "playground.html\nPress Ctrl+C to stop.");
    }

    private static void serve(HttpExchange exchange, Path root) throws IOException {
        try {
            var headers = exchange.getResponseHeaders();
            headers.set("Cache-Control", "no-store");
            headers.set("X-Content-Type-Options", "nosniff");
            boolean head = exchange.getRequestMethod().equals("HEAD");
            if (!head && !exchange.getRequestMethod().equals("GET")) {
                headers.set("Allow", "GET, HEAD");
                exchange.sendResponseHeaders(405, -1);
                return;
            }
            String path = exchange.getRequestURI().getPath();
            if (path.equals("/") || path.equals("/styled-qr-kmp")) {
                headers.set("Location", BASE);
                exchange.sendResponseHeaders(302, -1);
                return;
            }
            if (path.startsWith(BASE)) path = path.substring(BASE.length());
            else path = path.substring(1);
            if (path.isEmpty()) path = "index.html";
            Path file = root;
            for (String part : path.split("/", -1)) {
                if (!part.matches("[a-zA-Z0-9_-][a-zA-Z0-9_.-]*")) {
                    exchange.sendResponseHeaders(404, -1);
                    return;
                }
                file = file.resolve(part);
                if (Files.isSymbolicLink(file)) {
                    exchange.sendResponseHeaders(404, -1);
                    return;
                }
            }
            if (!Files.isRegularFile(file) || !file.toRealPath().startsWith(root)) {
                exchange.sendResponseHeaders(404, -1);
                return;
            }
            String extension = path.substring(path.lastIndexOf('.') + 1);
            headers.set("Content-Type", TYPES.getOrDefault(extension, "application/octet-stream"));
            long size = Files.size(file);
            if (head) headers.set("Content-Length", Long.toString(size));
            exchange.sendResponseHeaders(200, head ? -1 : size);
            if (!head) Files.copy(file, exchange.getResponseBody());
        } finally {
            exchange.close();
        }
    }
}
