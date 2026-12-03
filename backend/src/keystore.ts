import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface GenerateKeystoreParams {
  outputPath: string;
  keystorePassword: string;
  keyAlias: string;
  keyPassword: string;
  commonName?: string;
  organization?: string;
  country?: string;
  validityDays?: number;
}

function sanitizeDnameField(val: string | undefined, fallback: string): string {
  const cleaned = (val || fallback).replace(/[,=+<>#;"\\]/g, ' ').trim();
  return cleaned || fallback;
}

export async function generateKeystore(params: GenerateKeystoreParams): Promise<string> {
  const keytoolBin = process.env.KEYTOOL_BIN || 'keytool';
  fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
  if (fs.existsSync(params.outputPath)) {
    fs.unlinkSync(params.outputPath);
  }

  const cn = sanitizeDnameField(params.commonName, 'KORX App');
  const org = sanitizeDnameField(params.organization, 'KORX Suite');
  const country = sanitizeDnameField(params.country, 'SA').slice(0, 2).toUpperCase();
  const validity = String(Math.max(365, Math.min(36500, params.validityDays || 10000)));
  const dname = `CN=${cn}, O=${org}, C=${country}`;

  const args = [
    '-genkeypair',
    '-v',
    '-keystore', params.outputPath,
    '-storetype', 'JKS',
    '-keyalg', 'RSA',
    '-keysize', '2048',
    '-validity', validity,
    '-alias', params.keyAlias,
    '-storepass', params.keystorePassword,
    '-keypass', params.keyPassword,
    '-dname', dname
  ];

  await execFileAsync(keytoolBin, args, { windowsHide: true });
  return params.outputPath;
}
