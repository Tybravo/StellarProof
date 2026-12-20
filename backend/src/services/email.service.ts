/**
 * SMTP email transport. Email is off unless `SMTP_HOST` and `EMAIL_FROM` are
 * both set.
 */
import nodemailer from "nodemailer";

const SMTP_TIMEOUT_MS = 10_000;

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export class EmailService {
  private transport?: ReturnType<typeof nodemailer.createTransport>;

  constructor(private readonly source: NodeJS.ProcessEnv = process.env) {}

  isConfigured(): boolean {
    return Boolean(this.source.SMTP_HOST && this.source.EMAIL_FROM);
  }

  async send(message: EmailMessage): Promise<void> {
    if (!this.isConfigured()) return;
    this.transport ??= this.createTransport();
    await this.transport.sendMail({ from: this.source.EMAIL_FROM, ...message });
  }

  private createTransport(): ReturnType<typeof nodemailer.createTransport> {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = this.source;
    return nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === "true",
      ...(SMTP_USER ? { auth: { user: SMTP_USER, pass: SMTP_PASS } } : {}),
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    });
  }
}

export const emailService = new EmailService();
