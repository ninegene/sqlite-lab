#!/usr/bin/env bash
# Build the SQLite "fiddle" shell (32-bit WebAssembly) from a release tag.
#
# Usage: build-fiddle.sh [FLAGS]
set -euo pipefail

readonly SCRIPT_NAME="${0##*/}"
readonly SQLITE_REPO="https://github.com/sqlite/sqlite.git"
readonly DEFAULT_TAG="version-3.54.1"
# Files fiddle needs at runtime. The .gz copies and the .c-pp.html template
# that the build also leaves in ext/wasm/fiddle are not needed.
readonly RUNTIME_FILES="index.html fiddle.js fiddle-worker.js fiddle-module.js fiddle-module.wasm sqlite3-opfs-async-proxy.js"

# Help layout: see references/usage-help.md in the bash-scripting skill.
usage() {
	cat <<USAGE
Build the SQLite fiddle shell (32-bit WebAssembly) from a release tag

Usage: ${SCRIPT_NAME} [FLAGS]

Flags:
  -t, --tag <TAG>    SQLite release tag to build [default: ${DEFAULT_TAG}]
  -w, --work <DIR>   Directory for the source checkout [default: build]
  -o, --out <DIR>    Directory that receives the runtime files
                     [default: build/fiddle]
  -h, --help         Print help

Environment:
  EMCC        Path to emcc [default: emcc from PATH]
  WASM_STRIP  Path to wasm-strip [default: wasm-strip from PATH]
  WASM_OPT    Path to wasm-opt [default: wasm-opt from PATH, else the one
              bundled with Homebrew's emscripten]

Examples:
    \$ ${SCRIPT_NAME}

    \$ ${SCRIPT_NAME} --tag version-3.54.1 --out build/site/fiddle
USAGE
}

log() { printf '%s\n' "$*" >&2; }

die() {
	log "${SCRIPT_NAME}: error: $*"
	exit 1
}

# Report a usage error on stderr and exit 2, like clap-based CLIs.
usage_error() {
	log "${SCRIPT_NAME}: error: $*"
	log ""
	log "Usage: ${SCRIPT_NAME} [FLAGS]"
	log ""
	log "For more information, try '--help'."
	exit 2
}

require_cmd() {
	command -v "$1" >/dev/null 2>&1 || die "missing required command: $1"
}

# Set TAG, WORK_DIR and OUT_DIR from the command line.
parse_args() {
	TAG="${DEFAULT_TAG}" WORK_DIR="build" OUT_DIR=""
	while [[ $# -gt 0 ]]; do
		case "$1" in
		-h | --help)
			usage
			exit 0
			;;
		-t | --tag)
			[[ $# -ge 2 ]] || usage_error "$1 needs a value"
			TAG="$2"
			shift
			;;
		--tag=*) TAG="${1#*=}" ;;
		-w | --work)
			[[ $# -ge 2 ]] || usage_error "$1 needs a value"
			WORK_DIR="$2"
			shift
			;;
		--work=*) WORK_DIR="${1#*=}" ;;
		-o | --out)
			[[ $# -ge 2 ]] || usage_error "$1 needs a value"
			OUT_DIR="$2"
			shift
			;;
		--out=*) OUT_DIR="${1#*=}" ;;
		-?*) usage_error "unknown flag: $1" ;;
		*) usage_error "unexpected argument: $1" ;;
		esac
		shift
	done
	[[ -n "${OUT_DIR}" ]] || OUT_DIR="${WORK_DIR}/fiddle"
}

# Print the wasm-opt to use. Homebrew's emscripten bundles binaryen but does
# not put wasm-opt on PATH.
find_wasm_opt() {
	local found brew_prefix
	if [[ -n "${WASM_OPT:-}" ]]; then
		printf '%s\n' "${WASM_OPT}"
	elif found="$(command -v wasm-opt)"; then
		printf '%s\n' "${found}"
	elif command -v brew >/dev/null 2>&1 &&
		brew_prefix="$(brew --prefix emscripten 2>/dev/null)" &&
		[[ -x "${brew_prefix}/libexec/binaryen/bin/wasm-opt" ]]; then
		printf '%s\n' "${brew_prefix}/libexec/binaryen/bin/wasm-opt"
	else
		die "wasm-opt not found: set WASM_OPT or install binaryen"
	fi
}

# Shallow-clone the release tag, or check that an existing checkout has it.
fetch_source() {
	local src="$1" tag="$2"
	if [[ -d "${src}/.git" ]]; then
		# A commit can carry several tags (SQLite also tags "release").
		grep -Fxq -- "${tag}" <<<"$(git -C "${src}" tag --points-at HEAD)" ||
			die "${src} is not at ${tag}; remove it and rerun"
		log "using existing checkout ${src} (${tag})"
	else
		git clone --depth 1 --branch "${tag}" "${SQLITE_REPO}" "${src}"
	fi
}

# Generate the amalgamation. SQLite's configure only recognizes an emsdk
# directory, so it never writes ext/wasm/config.make for other installs of
# emscripten; write_config_make covers that.
generate_amalgamation() {
	local src="$1"
	[[ -f "${src}/sqlite3.c" ]] && return 0
	(cd "${src}" && ./configure --enable-all && make sqlite3.c)
}

write_config_make() {
	local src="$1" emcc="$2" strip="$3" opt="$4"
	# With an emsdk, configure already wrote this file, read-only.
	rm -f "${src}/ext/wasm/config.make"
	printf '%s\n' \
		"bin.bash = /bin/bash" \
		"bin.emcc = ${emcc}" \
		"bin.wasm-strip = ${strip}" \
		"bin.wasm-opt = ${opt}" \
		"" \
		"SHELL = \$(bin.bash)" \
		>"${src}/ext/wasm/config.make"
}

# The 3.54.1 makefile builds 64-bit WebAssembly by default, which fewer
# browsers run. An empty emcc.MEMORY64 gives the 32-bit build that sqlite.org
# serves.
build_fiddle() {
	local src="$1"
	make -C "${src}/ext/wasm" clean-fiddle
	make -C "${src}/ext/wasm" fiddle emcc.MEMORY64=
}

copy_runtime_files() {
	local src="$1" out="$2" file
	mkdir -p "${out}"
	for file in ${RUNTIME_FILES}; do
		[[ -f "${src}/ext/wasm/fiddle/${file}" ]] || die "build did not produce ${file}"
		cp -f "${src}/ext/wasm/fiddle/${file}" "${out}/${file}"
	done
}

main() {
	parse_args "$@"
	local emcc strip opt src
	emcc="${EMCC:-emcc}"
	strip="${WASM_STRIP:-wasm-strip}"
	require_cmd git
	require_cmd make
	require_cmd cc
	require_cmd "${emcc}"
	require_cmd "${strip}"
	opt="$(find_wasm_opt)"
	mkdir -p "${WORK_DIR}"
	src="$(cd "${WORK_DIR}" && pwd)/sqlite"
	fetch_source "${src}" "${TAG}"
	generate_amalgamation "${src}"
	write_config_make "${src}" "$(command -v "${emcc}")" "$(command -v "${strip}")" "${opt}"
	build_fiddle "${src}"
	copy_runtime_files "${src}" "${OUT_DIR}"
	log "fiddle ${TAG} is in ${OUT_DIR}"
}

# Run only when executed, so the functions can be sourced by tests.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
	main "$@"
fi
