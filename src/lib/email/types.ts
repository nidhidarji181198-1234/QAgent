export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export interface EmailProvider {
  send(params: SendEmailParams): Promise<{ success: boolean; error?: string }>;
}
