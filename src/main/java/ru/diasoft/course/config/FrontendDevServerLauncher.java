package ru.diasoft.course.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.ContextClosedEvent;

import java.io.File;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.Executors;

//Для личной отладки чтобы не кидать через постман
@Configuration
@Profile("dev")
public class FrontendDevServerLauncher implements ApplicationListener<ApplicationReadyEvent> {

    private static final Logger log = LoggerFactory.getLogger(FrontendDevServerLauncher.class);
    private static final int DEV_PORT = 5173;

    private Process frontendProcess;

    @Override
    public void onApplicationEvent(ApplicationReadyEvent event) {
        String auto = System.getenv().getOrDefault("FRONTEND_AUTOSTART", "true");
        if (!"true".equalsIgnoreCase(auto)) {
            log.info("[frontend] Autostart disabled by FRONTEND_AUTOSTART={}", auto);
            return;
        }

        if (isDevServerUp()) {
            log.info("[frontend] Vite dev server already running on port {}", DEV_PORT);
            return;
        }

        File projectRoot = new File(System.getProperty("user.dir"));
        File frontendDir = Path.of(projectRoot.getAbsolutePath(), "frontend").toFile();
        if (!frontendDir.exists()) {
            log.warn("[frontend] Directory '{}' not found. Skip starting dev server.", frontendDir.getAbsolutePath());
            return;
        }

        String npmCmd = detectNpmCommand();

        installDepsIfNeeded(frontendDir, npmCmd);

        ProcessBuilder pb = new ProcessBuilder(npmCmd, "run", "dev");
        pb.directory(frontendDir);
        pb.redirectErrorStream(true);

        try {
            frontendProcess = pb.start();
            var exec = Executors.newSingleThreadExecutor(r -> {
                Thread t = new Thread(r, "frontend-dev-logger");
                t.setDaemon(true);
                return t;
            });
            exec.submit(() -> {
                try (var reader = new java.io.BufferedReader(
                        new java.io.InputStreamReader(frontendProcess.getInputStream()))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        log.info("[frontend] {}", line);
                    }
                } catch (IOException ignored) {
                }
            });

            // wait briefly for server to come up
            long start = System.currentTimeMillis();
            while (System.currentTimeMillis() - start < Duration.ofSeconds(20).toMillis()) {
                if (isDevServerUp()) {
                    log.info("[frontend] Dev server is up at http://localhost:{}", DEV_PORT);
                    break;
                }
                Thread.sleep(500);
            }
        } catch (Exception e) {
            log.warn("[frontend] Failed to start dev server: {}", e.getMessage());
        }

        event.getApplicationContext().addApplicationListener((ApplicationListener<ContextClosedEvent>) evt -> stop());
    }

    private String detectNpmCommand() {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        boolean isWindows = os.contains("win");
        return isWindows ? "npm.cmd" : "npm";
    }

    private boolean isDevServerUp() {
        try {
            URL u = URI.create("http://localhost:" + DEV_PORT + "/").toURL();
            HttpURLConnection c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(500);
            c.setReadTimeout(500);
            c.setRequestMethod("GET");
            int code = c.getResponseCode();
            return code >= 200 && code < 500;
        } catch (Exception e) {
            return false;
        }
    }

    private void stop() {
        if (frontendProcess != null && frontendProcess.isAlive()) {
            log.info("[frontend] Stopping Vite dev server");
            frontendProcess.destroy();
        }
    }

    private void installDepsIfNeeded(File frontendDir, String npmCmd) {
        File nodeModules = new File(frontendDir, "node_modules");
        if (nodeModules.exists()) {
            return;
        }
        try {
            boolean hasLock = new File(frontendDir, "package-lock.json").exists();
            String installCmd = hasLock ? "ci" : "install";
            log.info("[frontend] Installing dependencies: npm {} (first run)", installCmd);
            ProcessBuilder pb = new ProcessBuilder(npmCmd, installCmd);
            pb.directory(frontendDir);
            pb.redirectErrorStream(true);
            int code = runAndPipe(pb);
            if (code != 0) {
                log.warn("[frontend] 'npm {}' exited with code {}. You may need to run it manually.", installCmd, code);
            }
        } catch (Exception e) {
            log.warn("[frontend] Failed to install dependencies: {}", e.getMessage());
        }
    }

    private int runAndPipe(ProcessBuilder pb) throws IOException, InterruptedException {
        Process p = pb.start();
        var exec = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "frontend-install-logger");
            t.setDaemon(true);
            return t;
        });
        exec.submit(() -> {
            try (var reader = new java.io.BufferedReader(new java.io.InputStreamReader(p.getInputStream()))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    log.info("[frontend] {}", line);
                }
            } catch (IOException ignored) {
            }
        });
        return p.waitFor();
    }
}
