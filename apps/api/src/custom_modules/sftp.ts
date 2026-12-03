import { createHash } from "crypto";
import * as config from "./../config";
import SftpClient from "ssh2-sftp-client";

/**
 * SHA256 fingerprint (OpenSSH format, without the "SHA256:" prefix) of the Nets
 * SFTP server's RSA host key, seen 2026-12-03. Without it any host on the path
 * could pose as Nets and receive our AvtaleGiro files. If Nets rotates the key,
 * set GIRO_SFTP_HOST_KEY_SHA256 to the new fingerprint after confirming it with Nets.
 */
const DEFAULT_HOST_KEY_SHA256 = "J31Jzd539/h0Yf71IBiJc7lbFB1nW5gbkYOJhxmDVrM";

/**
 * Nets offers no post-quantum key exchange (mlkem768x25519-sha256 / sntrup761),
 * and ssh2 couldn't use it anyway. After the Dec 2026 NSA advisory on 256-bit
 * elliptic curves (X25519, P-256), we avoid ECC key exchange and use large
 * finite-field DH groups instead. Switch to mlkem768x25519-sha256 once both
 * Nets and our SSH library support it.
 */
export const SFTP_ALGORITHMS = {
  kex: [
    "diffie-hellman-group16-sha512",
    "diffie-hellman-group18-sha512",
    "diffie-hellman-group-exchange-sha256",
  ],
  serverHostKey: ["rsa-sha2-512", "rsa-sha2-256"],
  cipher: ["aes256-gcm@openssh.com", "aes256-ctr", "aes128-gcm@openssh.com", "aes128-ctr"],
} as const;

export const hostKeyMatches = (key: Buffer, expected: string): boolean =>
  createHash("sha256").update(key).digest("base64").replace(/=+$/, "") ===
  expected.replace(/^SHA256:/, "").replace(/=+$/, "");

export async function getConnection() {
  const sftp = new SftpClient();
  const expectedHostKey = process.env.GIRO_SFTP_HOST_KEY_SHA256 || DEFAULT_HOST_KEY_SHA256;

  await sftp.connect({
    host: config.giro_sftp_server,
    port: 10026,
    username: config.giro_sftp_user,
    privateKey: config.giro_sftp_key,
    passphrase: config.giro_sftp_key_passphrase,
    algorithms: {
      kex: [...SFTP_ALGORITHMS.kex],
      serverHostKey: [...SFTP_ALGORITHMS.serverHostKey],
      cipher: [...SFTP_ALGORITHMS.cipher],
    },
    hostVerifier: (key: Buffer) => hostKeyMatches(key, expectedHostKey),
  } as SftpClient.ConnectOptions);

  return sftp;
}
