import initWasm, {
  inspect_zip_security,
  sha256_hex,
  sign_request_hmac,
  validate_build_inputs
} from './wasm/korx_wasm_core';

let wasmInitialized = false;

async function ensureWasm(): Promise<void> {
  if (!wasmInitialized) {
    await initWasm();
    wasmInitialized = true;
  }
}

export interface ZipSecurityReport {
  valid: boolean;
  fileCount: number;
  hasIndexHtml: boolean;
  totalUncompressedBytes: number;
  sha256Hex: string;
}

export interface InputValidationReport {
  valid: boolean;
  sanitizedAppName: string;
}

export async function inspectZipWithWasm(file: File): Promise<ZipSecurityReport> {
  await ensureWasm();
  const buf = new Uint8Array(await file.arrayBuffer());
  const raw = inspect_zip_security(buf);
  return JSON.parse(String(raw)) as ZipSecurityReport;
}

export async function validateInputsWithWasm(
  appName: string,
  packageName: string,
  sourceType: string,
  url: string
): Promise<InputValidationReport> {
  await ensureWasm();
  const raw = validate_build_inputs(appName, packageName, sourceType, url);
  return JSON.parse(String(raw)) as InputValidationReport;
}

export async function signPayloadHmacWithWasm(payload: string, key: string): Promise<string> {
  await ensureWasm();
  return sign_request_hmac(payload, key);
}

export async function sha256WithWasm(data: Uint8Array): Promise<string> {
  await ensureWasm();
  return sha256_hex(data);
}
