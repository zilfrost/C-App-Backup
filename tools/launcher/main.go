package main

import (
	"flag"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
)

const (
	appName    = "automotive-learning-launcher"
	appVersion = "1.0.0"
)

var requiredDirs = []string{
	"content/schema",
	"content/modules",
	"content/quizzes",
	"src/app",
	"src/components",
	"src/core",
	"firmware/startup",
	"firmware/drivers",
	"firmware/apps",
	"simulators",
	"tools",
	"docs",
	"tests/unit",
	"tests/e2e",
}

func main() {
	checkOnly := flag.Bool("check-only", false, "Verify workspace and .tools/ toolchains without starting the app")
	forceDownload := flag.Bool("force-download", false, "Re-download portable toolchains into .tools/")
	port := flag.Int("port", 3000, "Port for the Next.js learning dashboard")
	noBrowser := flag.Bool("no-browser", false, "Do not automatically open the browser")
	showVersion := flag.Bool("version", false, "Print version information and exit")

	flag.Usage = func() {
		fmt.Fprintf(os.Stderr, "%s v%s - Self-contained launcher for Automotive Embedded Learning App\n\n", appName, appVersion)
		fmt.Fprintf(os.Stderr, "Usage:\n  %s [flags]\n\nFlags:\n", appName)
		flag.PrintDefaults()
	}

	flag.Parse()

	if *showVersion {
		fmt.Printf("%s v%s (%s/%s)\n", appName, appVersion, runtime.GOOS, runtime.GOARCH)
		return
	}

	root, err := resolveWorkspaceRoot()
	if err != nil {
		fmt.Fprintf(os.Stderr, "[ERROR] Failed to resolve workspace root: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("==> Automotive Embedded Learning App (%s v%s)\n", appName, appVersion)
	fmt.Printf("    Workspace: %s\n", root)

	if err := ensureWorkspaceTree(root); err != nil {
		fmt.Fprintf(os.Stderr, "[ERROR] Workspace tree initialization failed: %v\n", err)
		os.Exit(1)
	}

	if err := runBootstrap(root, *checkOnly, *forceDownload); err != nil {
		fmt.Fprintf(os.Stderr, "[WARN] Toolchain bootstrap reported an issue: %v\n", err)
		if *checkOnly {
			os.Exit(1)
		}
	}

	if *checkOnly {
		fmt.Println("[OK] Check-only preflight completed.")
		return
	}

	env := buildIsolatedEnv(root)
	if err := startDashboard(root, env, *port, *noBrowser); err != nil {
		fmt.Fprintf(os.Stderr, "[ERROR] Failed to run dashboard: %v\n", err)
		os.Exit(1)
	}
}

func resolveWorkspaceRoot() (string, error) {
	exePath, err := os.Executable()
	if err == nil {
		exeDir := filepath.Dir(exePath)
		if _, statErr := os.Stat(filepath.Join(exeDir, "package.json")); statErr == nil {
			return exeDir, nil
		}
		parent := filepath.Dir(exeDir)
		if _, statErr := os.Stat(filepath.Join(parent, "package.json")); statErr == nil {
			return parent, nil
		}
	}
	return os.Getwd()
}

func ensureWorkspaceTree(root string) error {
	for _, rel := range requiredDirs {
		full := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(full, 0o755); err != nil {
			return fmt.Errorf("mkdir %s: %w", rel, err)
		}
	}
	return nil
}

func runBootstrap(root string, checkOnly, forceDownload bool) error {
	script := filepath.Join(root, "tools", "bootstrap.ps1")
	if _, err := os.Stat(script); err != nil {
		return fmt.Errorf("missing %s", script)
	}

	args := []string{"-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script}
	if checkOnly {
		args = append(args, "-CheckOnly")
	}
	if forceDownload {
		args = append(args, "-ForceDownload")
	}

	cmd := exec.Command("powershell.exe", args...)
	cmd.Dir = root
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	return cmd.Run()
}

func buildIsolatedEnv(root string) []string {
	toolBins := []string{
		filepath.Join(root, ".tools", "arm-toolchain", "bin"),
		filepath.Join(root, ".tools", "mingw", "bin"),
		filepath.Join(root, ".tools", "python"),
		filepath.Join(root, ".tools", "python", "Scripts"),
	}

	existingPath := os.Getenv("PATH")
	newPath := strings.Join(toolBins, string(os.PathListSeparator))
	if existingPath != "" {
		newPath = newPath + string(os.PathListSeparator) + existingPath
	}

	env := os.Environ()
	out := make([]string, 0, len(env)+1)
	replaced := false
	for _, kv := range env {
		if strings.HasPrefix(strings.ToUpper(kv), "PATH=") {
			out = append(out, "PATH="+newPath)
			replaced = true
		} else {
			out = append(out, kv)
		}
	}
	if !replaced {
		out = append(out, "PATH="+newPath)
	}
	return out
}

func startDashboard(root string, env []string, port int, noBrowser bool) error {
	npmCmd := "npm.cmd"
	if runtime.GOOS != "windows" {
		npmCmd = "npm"
	}

	nextDir := filepath.Join(root, ".next")
	subCmd := "dev"
	if _, err := os.Stat(nextDir); err == nil {
		subCmd = "start"
	}

	cmd := exec.Command(npmCmd, "run", subCmd, "--", "-p", fmt.Sprintf("%d", port))
	cmd.Dir = root
	cmd.Env = env
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	cmd.Stdin = os.Stdin

	if err := cmd.Start(); err != nil {
		return err
	}

	if !noBrowser && runtime.GOOS == "windows" {
		url := fmt.Sprintf("http://localhost:%d", port)
		_ = exec.Command("cmd", "/c", "start", "", url).Start()
	}

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	doneCh := make(chan error, 1)
	go func() {
		doneCh <- cmd.Wait()
	}()

	select {
	case <-sigCh:
		fmt.Println("\n[INFO] Shutting down dashboard...")
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
		return nil
	case err := <-doneCh:
		return err
	}
}
