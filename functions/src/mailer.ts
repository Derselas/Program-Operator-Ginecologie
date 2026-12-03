import nodemailer from 'nodemailer';

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSendResult {
  status: 'sent' | 'simulated' | 'error';
  messageId?: string;
  error?: string;
  transportMode: 'smtp' | 'local-simulated';
}

export async function sendEmail(payload: EmailPayload): Promise<EmailSendResult> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || '587');
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from =
    process.env.SMTP_FROM?.trim() ||
    (user ? `"Bloc Operator Obstetrică-Ginecologie" <${user}>` : '"Bloc Operator Obstetrică-Ginecologie" <noreply@bloc-operator.local>');

  // Dacă SMTP nu este configurat (de ex. rulare locală în emulator înainte de configurarea SMTP),
  // folosim transportul JSON de la nodemailer pentru a simula și valida payload-ul fără a bloca testarea.
  if (!host || !user || !pass) {
    try {
      const simTransporter = nodemailer.createTransport({ jsonTransport: true });
      const info = await simTransporter.sendMail({
        from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
      });
      return {
        status: 'simulated',
        messageId: info.messageId,
        transportMode: 'local-simulated',
      };
    } catch (err) {
      return {
        status: 'error',
        error: err instanceof Error ? err.message : 'Eroare la simularea trimiterii e-mailului.',
        transportMode: 'local-simulated',
      };
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
    });

    const info = await transporter.sendMail({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    });

    return {
      status: 'sent',
      messageId: info.messageId,
      transportMode: 'smtp',
    };
  } catch (err) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : 'Eroare necunoscută la trimiterea SMTP.',
      transportMode: 'smtp',
    };
  }
}
