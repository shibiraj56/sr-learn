import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

export interface CertificatePdfPayload {
  title: string;
  organizationName: string;
  tagline: string;
  description: string;
  studentName: string;
  programName: string;
  trackName: string;
  duration: string;
  issueDate: Date;
  completionDate: Date;
  certificateNumber: string;
  verificationUrl: string;
  signatureName: string;
  signatureDesignation: string;
  secondSignatureName?: string | null;
  secondSignatureDesignation?: string | null;
  primaryColor: string;
  secondaryColor: string;
  footerText: string;
  showVerificationQr: boolean;
}

export async function generateCertificatePdfBuffer(
  payload: CertificatePdfPayload,
): Promise<Buffer> {
  const qrBuffer = payload.showVerificationQr
    ? await QRCode.toBuffer(payload.verificationUrl, {
        width: 110,
        margin: 1,
        color: {
          dark: payload.secondaryColor || '#09090B',
          light: '#FFFFFF',
        },
      })
    : null;

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 36,
      info: {
        Title: `${payload.title} - ${payload.studentName}`,
        Author: payload.organizationName,
        Subject: `Certificate ${payload.certificateNumber}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const width = doc.page.width; // 841.89
    const height = doc.page.height; // 595.28
    const primary = payload.primaryColor || '#7C3AED';
    const secondary = payload.secondaryColor || '#09090B';

    // White background
    doc.rect(0, 0, width, height).fill('#FFFFFF');

    // Top accent bar
    doc.rect(0, 0, width, 14).fill(primary);
    doc.rect(0, height - 14, width, 14).fill(secondary);

    // Outer & inner decorative borders
    doc
      .lineWidth(2)
      .strokeColor(primary)
      .rect(24, 24, width - 48, height - 48)
      .stroke();

    doc
      .lineWidth(0.75)
      .strokeColor('#D4D4D8')
      .rect(32, 32, width - 64, height - 64)
      .stroke();

    // Organization Header
    doc
      .fillColor(secondary)
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(payload.organizationName.toUpperCase(), 50, 54, {
        align: 'center',
        width: width - 100,
        characterSpacing: 2,
      });

    doc
      .fillColor(primary)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(payload.tagline.toUpperCase(), 50, 80, {
        align: 'center',
        width: width - 100,
        characterSpacing: 2.5,
      });

    // Divider line
    doc
      .moveTo(width / 2 - 90, 102)
      .lineTo(width / 2 + 90, 102)
      .lineWidth(1.5)
      .strokeColor(primary)
      .stroke();

    // Certificate Title
    doc
      .fillColor(secondary)
      .font('Helvetica-Bold')
      .fontSize(28)
      .text(payload.title, 60, 118, {
        align: 'center',
        width: width - 120,
      });

    // Subtitle
    doc
      .fillColor('#52525B')
      .font('Helvetica')
      .fontSize(12)
      .text('This is proudly presented to', 60, 162, {
        align: 'center',
        width: width - 120,
      });

    // Student Name
    doc
      .fillColor(primary)
      .font('Helvetica-Bold')
      .fontSize(32)
      .text(payload.studentName, 60, 186, {
        align: 'center',
        width: width - 120,
      });

    // Underline under student name
    doc
      .moveTo(width / 2 - 170, 228)
      .lineTo(width / 2 + 170, 228)
      .lineWidth(1)
      .strokeColor('#E4E4E7')
      .stroke();

    // Description
    doc
      .fillColor('#3F3F46')
      .font('Helvetica')
      .fontSize(12)
      .text(payload.description, 95, 244, {
        align: 'center',
        width: width - 190,
        lineGap: 4,
      });

    // Program & Track highlight box
    doc.roundedRect(120, 304, width - 240, 62, 8).fillAndStroke('#F8F5FF', '#E9D5FF');

    doc
      .fillColor(secondary)
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(`${payload.programName} — ${payload.trackName}`, 130, 316, {
        align: 'center',
        width: width - 260,
      });

    const formattedCompletion = payload.completionDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const formattedIssue = payload.issueDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    doc
      .fillColor('#52525B')
      .font('Helvetica')
      .fontSize(10.5)
      .text(
        `${payload.duration ? `Duration: ${payload.duration}  |  ` : ''}Completed: ${formattedCompletion}  |  Issued: ${formattedIssue}`,
        130,
        340,
        {
          align: 'center',
          width: width - 260,
        },
      );

    // Signatures
    const sigY = 420;
    const hasSecond = Boolean(payload.secondSignatureName);

    if (hasSecond) {
      doc
        .moveTo(90, sigY + 26)
        .lineTo(270, sigY + 26)
        .lineWidth(1)
        .strokeColor('#A1A1AA')
        .stroke();
      doc
        .fillColor(secondary)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(payload.signatureName, 90, sigY + 32, { width: 180, align: 'center' });
      doc
        .fillColor('#71717A')
        .font('Helvetica')
        .fontSize(9.5)
        .text(payload.signatureDesignation, 90, sigY + 47, { width: 180, align: 'center' });

      doc
        .moveTo(330, sigY + 26)
        .lineTo(510, sigY + 26)
        .lineWidth(1)
        .strokeColor('#A1A1AA')
        .stroke();
      doc
        .fillColor(secondary)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(payload.secondSignatureName ?? '', 330, sigY + 32, {
          width: 180,
          align: 'center',
        });
      doc
        .fillColor('#71717A')
        .font('Helvetica')
        .fontSize(9.5)
        .text(payload.secondSignatureDesignation ?? '', 330, sigY + 47, {
          width: 180,
          align: 'center',
        });
    } else {
      doc
        .moveTo(90, sigY + 26)
        .lineTo(290, sigY + 26)
        .lineWidth(1)
        .strokeColor('#A1A1AA')
        .stroke();
      doc
        .fillColor(secondary)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(payload.signatureName, 90, sigY + 32, { width: 200, align: 'center' });
      doc
        .fillColor('#71717A')
        .font('Helvetica')
        .fontSize(9.5)
        .text(payload.signatureDesignation, 90, sigY + 47, { width: 200, align: 'center' });
    }

    // QR Code & Verification info on bottom right
    if (qrBuffer) {
      doc.image(qrBuffer, width - 160, 400, { width: 88, height: 88 });
      doc
        .fillColor('#52525B')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('SCAN TO VERIFY', width - 172, 492, { width: 112, align: 'center' });
    }

    // Certificate Number & Footer
    doc
      .fillColor('#52525B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(`Certificate No: ${payload.certificateNumber}`, 54, 514, { width: 320 });

    doc
      .fillColor('#71717A')
      .font('Helvetica')
      .fontSize(8)
      .text(payload.footerText, 54, 530, { width: 420 });

    doc
      .fillColor(primary)
      .font('Helvetica')
      .fontSize(8)
      .text(payload.verificationUrl, width - 370, 530, { width: 316, align: 'right' });

    doc.end();
  });
}
