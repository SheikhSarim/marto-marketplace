
import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  // CUSTOMER ACCOUNT STATUS COLORS
  private readonly statusColors: Record<string, string> = {
    ACTIVE: '#16A34A',     // Green
    INACTIVE: '#6B7280',   // Grey
    PENDING: '#D97706',    // Amber
    SUSPENDED: '#DC2626',  // Red
    DISABLED: '#4B5563',   // Dark Grey
    REMOVED: '#991B1B',    // Dark Red
  };

  constructor(private readonly mailerService: MailerService) {}

  // GET CUSTOMER ACCOUNT STATUS COLOR
  private getStatusColor(status: string): string {
    return this.statusColors[status?.toUpperCase()] ?? '#374151';
  }

  // EXISTING SELLER APPLICATION STATUS EMAIL
  async sendSellerApplicationStatus(data: {
    email: string;
    businessName: string;
    status: string;
    description: string;
    submittedAt: string;
  }): Promise<void> {
    try {
      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: 'Marto Marketplace — Seller Application Update',
        template: 'seller/application-status',
        context: {
          businessName: data.businessName,
          status: data.status,
          description: data.description,
          submittedAt: data.submittedAt,
        },
      });

      this.logger.log(
        `Application status email accepted for ${data.email}. Message ID: ${result.messageId}`,
      );
    } catch (error) {
      this.logger.error(
        'Failed to send seller application status email.',
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }

  // SELLER APPROVAL EMAIL
  async sendSellerApprovalEmail(data: {
    email: string;
    businessName: string;
    submittedAt: string;
  }): Promise<void> {
    try {
      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: 'Marto Marketplace — Your Seller Application is Approved!',
        template: 'seller/application-approved',
        context: {
          businessName: data.businessName,
          submittedAt: data.submittedAt,
        },
      });

      this.logger.log(
        `Seller approval email accepted for ${data.email}. Message ID: ${result.messageId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send seller approval email to ${data.email}.`,
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }

  // SELLER REJECTION EMAIL
  async sendSellerRejectionEmail(data: {
    email: string;
    businessName: string;
    reason: string;
    submittedAt: string;
  }): Promise<void> {
    try {
      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: 'Marto Marketplace — Seller Application Update',
        template: 'seller/application-rejected',
        context: {
          businessName: data.businessName,
          reason: data.reason,
          submittedAt: data.submittedAt,
        },
      });

      this.logger.log(
        `Seller rejection email accepted for ${data.email}. Message ID: ${result.messageId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send seller rejection email to ${data.email}.`,
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }

  // EXISTING EMAIL VERIFICATION
  async sendEmailVerification(data: {
    email: string;
    name: string;
    verificationUrl: string;
    expiresInHours: number;
  }): Promise<void> {
    try {
      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: 'Marto Marketplace — Verify your email address',
        template: 'seller/email-verification',
        context: {
          name: data.name,
          verificationUrl: data.verificationUrl,
          expiresInHours: data.expiresInHours,
        },
      });

      this.logger.log(
        `Verification email accepted for ${data.email}. Message ID: ${result.messageId}`,
      );
    } catch (error) {
      this.logger.error(
        'Failed to send seller email-verification email.',
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }

  // EMAIL CHANGE VERIFICATION
  async sendEmailChangeVerification(data: {
    email: string;
    name: string;
    verificationUrl: string;
    expiresInHours: number;
  }): Promise<void> {
    try {
      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: 'Marto Marketplace — Verify Your New Email Address',
        template: 'users/email-change-verification',
        context: {
          name: data.name,
          verificationUrl: data.verificationUrl,
          expiresInHours: data.expiresInHours,
        },
      });

      this.logger.log(
        `Email change verification email accepted for ${data.email}. Message ID: ${result.messageId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send email change verification to ${data.email}.`,
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }

  // PASSWORD RESET EMAIL
  async sendPasswordResetEmail(data: {
    email: string;
    name: string;
    resetUrl: string;
  }): Promise<void> {
    await this.mailerService.sendMail({
      to: data.email,
      subject: 'Marto Marketplace - Reset Your Password',
      template: 'customers/password-reset',
      context: {
        name: data.name,
        resetUrl: data.resetUrl,
      },
    });
  }

  // CUSTOMER PROFILE PICTURE UPDATE NOTIFICATION
  async sendCustomerProfilePictureNotification(data: {
    email: string;
    name: string;
    action: 'UPDATED' | 'REMOVED';
  }): Promise<void> {
    const isUpdated = data.action === 'UPDATED';

    this.logger.log('📧 [PROFILE EMAIL] Notification process started');
    this.logger.log(`📧 [PROFILE EMAIL] Recipient: ${data.email}`);
    this.logger.log(`📧 [PROFILE EMAIL] Action: ${data.action}`);

    try {
      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: isUpdated
          ? 'Marto Marketplace — Profile Picture Updated'
          : 'Marto Marketplace — Profile Picture Removed',
        template: 'customers/profile-pic-notification',
        context: {
          name: data.name,
          action: data.action,
          actionMessage: isUpdated
            ? 'Your profile picture has been updated by the Marto Marketplace administration team.'
            : 'Your profile picture has been removed by the Marto Marketplace administration team and your default avatar has been restored.',
        },
      });

      this.logger.log(
        '✅ [PROFILE EMAIL] Email successfully accepted by mail transport',
      );
      this.logger.log(`✅ [PROFILE EMAIL] Recipient: ${data.email}`);
      this.logger.log(`✅ [PROFILE EMAIL] Message ID: ${result.messageId}`);
    } catch (error) {
      this.logger.error(
        `❌ [PROFILE EMAIL] Failed to send email to ${data.email}`,
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  // CUSTOMER ACCOUNT STATUS CHANGE NOTIFICATION
  async sendCustomerAccountStatusNotification(data: {
    email: string;
    name: string;
    previousStatus: string;
    newStatus: string;
    reason?: string | null;
  }): Promise<void> {
    try {
      const statusColor = this.getStatusColor(data.newStatus);

      const result = await this.mailerService.sendMail({
        to: data.email,
        subject: 'Marto Marketplace — Account Status Update',
        template: 'customers/account-status-notification',
        context: {
          name: data.name,
          previousStatus: data.previousStatus,
          newStatus: data.newStatus,
          statusColor,
          reason: data.reason || null,
        },
      });

      this.logger.log(
        `Customer account status notification accepted for ${data.email}. ` +
        `Status: ${data.newStatus}, Color: ${statusColor}, Message ID: ${result.messageId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send customer account status notification to ${data.email}.`,
        error instanceof Error ? error.stack : undefined,
      );

      throw error;
    }
  }
}
