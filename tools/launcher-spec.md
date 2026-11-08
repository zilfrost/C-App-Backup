# Architecture Specification: Self-Contained Launcher & Toolchain Bootstrap

**Document ID:** SPEC-BOOTSTRAP-001  
**Module:** `tools/`  
**Target Executable:** `automotive-learning-launcher.exe`  
**Skills Applied:** `cli-developer`, `devops-engineer`  
**Status:** Approved Architecture Specification  

---

## 1. Objective & Requirements

The Automotive Embedded Learning App is designed to run in zero-configuration student and laboratory environments on Windows without requiring manual administrative setup of toolchains. 

The bootstrap launcher (`automotive-learning-launcher.exe`) serves as the entry point:
1. **Workspace Health & Tree Scaffold:** Verifies or initializes the scientific workspace structure (`content/`, `src/`, `simulators/`, `firmware/`, `tools/`).
2. **Deterministic Toolchain Provisioning:** Downloads, verifies via SHA-256 checksums, and extracts portable versions of:
   - **Host C/C++ Compiler:** MinGW-w64 (`gcc`/`g++`) for building host tools, test runners, and simulation harnesses.
   - **Host Python Environment:** Lightweight Python 3.11+ embedded runtime for running validation scripts, CAN/UDS simulation helpers, and test scripts.
   - **Target ARM Cross-Compiler:** GNU Arm Embedded Toolchain (`arm-none-eabi-gcc`) specifically targeting STM32F407 (Cortex-M4, FPU, Thumb-2).
3. **Strict Environment Isolation:** Prepends `.tools/` binary directories strictly to the session-local `PATH` environment variable. The host machine registry and system PATH remain unpolluted.
4. **Interactive CLI UX:** Professional terminal interface featuring clear progress indicators, colored status indicators, and preflight health verification.

---

## 2. Toolchain Inventory & Release Manifest

All tools are extracted into a local, gitignored `.tools/` directory inside the project root:

```text
Learning_C_C++_app/
└── .tools/
    ├── mingw/                 # Host GCC/G++, make, gdb
    │   └── bin/ (gcc.exe, g++.exe, mingw32-make.exe)
    ├── python/                # Embedded Python runtime + pip
    │   ├── python.exe
    │   └── Scripts/
    └── arm-toolchain/         # Arm GNU Cross-Compiler
        └── bin/ (arm-none-eabi-gcc.exe, arm-none-eabi-objdump.exe, arm-none-eabi-size.exe)
```

### Download Sources & Verification Hashes
| Toolchain | Version | Upstream Distribution URL | Archive Format | Target Subdir |
| :--- | :--- | :--- | :--- | :--- |
| **GNU Arm Toolchain** | 13.3.rel1 | Arm Developer Official Release (`arm-none-eabi`) | `.zip` | `.tools/arm-toolchain` |
| **MinGW-w64 (GCC)** | 13.2.0 | WinLibs / MinGW-w64 UCRT runtime | `.zip` | `.tools/mingw` |
| **Embedded Python** | 3.11.9 | Python.org Windows 64-bit embeddable zip | `.zip` | `.tools/python` |

---

## 3. Toolchain Preflight & Target Compilation Flags

### STM32F407 Target Hardware Profile
The GNU Arm Toolchain must be verified against the exact hardware architecture of the STM32F407VG:
- **Core:** ARM Cortex-M4 (`-mcpu=cortex-m4`)
- **Instruction Set:** Thumb-2 (`-mthumb`)
- **Floating Point Unit:** Single-precision FPv4-SP-D16 (`-mfpu=fpv4-sp-d16`)
- **ABI:** Hard float calling convention (`-mfloat-abi=hard`)
- **Code Optimization:** High code density and debuggability (`-Os -g3 -Wall -Wextra -Werror -pedantic`)

### Verification Command Sequence:
```powershell
arm-none-eabi-gcc --version
arm-none-eabi-gcc -dM -E -mcpu=cortex-m4 -mfpu=fpv4-sp-d16 -mfloat-abi=hard - < /dev/null | grep -E "ARM_FEATURE_FPU|thumb"
```

---

## 4. Execution Flow of the Bootstrap Launcher

```mermaid
sequenceDiagram
    autonumber
    actor User as Learner / Developer
    participant Launcher as Launcher (.exe / bootstrap script)
    participant FS as Local Filesystem (.tools/)
    participant Web as Upstream Toolchain CDN
    participant App as Learning App (Next.js / Lab)

    User->>Launcher: Launch automotive-learning-launcher.exe
    Launcher->>FS: Check scientific workspace tree
    alt Folders Missing
        Launcher->>FS: Scaffold content/, firmware/, simulators/
    end
    
    Launcher->>FS: Inspect .tools/ for compilers
    alt MinGW Missing or Invalid
        Launcher->>Web: Download WinLibs MinGW-w64 zip
        Launcher->>FS: Verify SHA-256 & extract to .tools/mingw/
    end
    alt Python Missing or Invalid
        Launcher->>Web: Download Python Embed zip
        Launcher->>FS: Verify SHA-256 & extract to .tools/python/
    end
    alt Arm Toolchain Missing or Invalid
        Launcher->>Web: Download GNU Arm Toolchain zip
        Launcher->>FS: Verify SHA-256 & extract to .tools/arm-toolchain/
    end

    Launcher->>Launcher: Prepend .tools/*/bin to session $env:PATH
    Launcher->>FS: Verify toolchain health (arm-none-eabi-gcc --version)
    Launcher->>App: Spawn application web dashboard / interactive shell
    App-->>User: Ready to learn with zero host configuration
```

---

## 5. Security & Isolation Invariants
1. **Zero Registry Pollution:** No entries are written to `HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Control\Session Manager\Environment` or user registry keys.
2. **Session Scope Only:** Process environment inheritance guarantees that only processes spawned by the launcher inherit the portable toolchain `PATH`.
3. **Atomic Extraction:** Archives download to temporary files (`.tmp`) and extract atomically to prevent corrupted half-installed toolchains upon interrupted downloads.
4. **Git Boundary:** `.tools/` is strictly added to `.gitignore`.
