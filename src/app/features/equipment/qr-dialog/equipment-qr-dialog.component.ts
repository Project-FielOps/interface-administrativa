import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import QRCode from 'qrcode';
import { Equipment } from '../../../core/models/client.model';

export interface EquipmentQrDialogData {
  equipment: Equipment;
}

@Component({
  selector: 'app-equipment-qr-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>QR Code do equipamento</h2>
    <mat-dialog-content class="fo-qr-dialog-content">
      <p class="fo-qr-equipment-name">{{ data.equipment.name }}</p>
      <p class="fo-qr-equipment-meta">Patrimônio: {{ data.equipment.assetNumber || '-' }}</p>

      @if (qrDataUrl(); as qrDataUrl) {
        <img
          class="fo-qr-image"
          [src]="qrDataUrl"
          [alt]="'QR Code do equipamento ' + data.equipment.name"
        />
      } @else if (errorMessage()) {
        <p class="fo-dialog-error" role="alert">{{ errorMessage() }}</p>
      } @else {
        <mat-spinner diameter="36" aria-label="Gerando QR Code"></mat-spinner>
      }

      <p class="fo-qr-code-label">Código salvo no banco</p>
      <code class="fo-qr-code">{{ data.equipment.qrCode }}</code>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Fechar</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .fo-qr-dialog-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 280px;
        gap: 8px;
      }

      .fo-qr-equipment-name,
      .fo-qr-equipment-meta,
      .fo-qr-code-label,
      .fo-qr-code {
        margin: 0;
        text-align: center;
      }

      .fo-qr-equipment-name {
        font-weight: 700;
      }

      .fo-qr-equipment-meta,
      .fo-qr-code-label {
        color: var(--fo-text-muted, #5d6673);
      }

      .fo-qr-image {
        width: 280px;
        height: 280px;
        image-rendering: pixelated;
        border: 1px solid var(--fo-border, #dfe3e8);
        border-radius: 12px;
        margin: 12px 0;
      }

      .fo-qr-code {
        padding: 6px 10px;
        border-radius: 6px;
        background: #f4f5f7;
        font-family: monospace;
      }
    `,
  ],
})
export class EquipmentQrDialogComponent implements OnInit {
  readonly qrDataUrl = signal<string | null>(null);
  readonly errorMessage = signal('');

  constructor(@Inject(MAT_DIALOG_DATA) public readonly data: EquipmentQrDialogData) {}

  ngOnInit(): void {
    void this.generateQrCode();
  }

  private async generateQrCode(): Promise<void> {
    try {
      const qrCode = this.data.equipment.qrCode?.trim();
      if (!qrCode) {
        this.errorMessage.set('Este equipamento não possui QR Code salvo.');
        return;
      }
      this.qrDataUrl.set(
        await QRCode.toDataURL(qrCode, {
          width: 280,
          margin: 2,
          errorCorrectionLevel: 'M',
        }),
      );
    } catch {
      this.errorMessage.set('Não foi possível gerar a imagem do QR Code.');
    }
  }
}
