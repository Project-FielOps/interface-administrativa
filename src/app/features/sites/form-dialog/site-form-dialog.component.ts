import { Component, Inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { SitesService } from '../sites.service';
import { ClientsService } from '../../clients/clients.service';
import { Client, InspectionSite } from '../../../core/models/client.model';
import { extractErrorMessage } from '../../../shared/components/state-container/ui-state';

export interface SiteFormDialogData {
  site?: InspectionSite;
  clientId?: string;
}

@Component({
  selector: 'app-site-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatIconModule,
  ],
  templateUrl: './site-form-dialog.component.html',
  styles: [
    `
      .fo-site-dialog__heading {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 20px;
        padding: 24px 24px 8px;
      }

      .fo-site-dialog__heading h2 {
        margin: 0;
      }

      .fo-site-dialog__heading p {
        margin: 4px 0 0;
        color: var(--fo-text-secondary);
        font-size: 13px;
      }

      .fo-site-dialog__heading > mat-icon {
        display: grid;
        width: 40px;
        height: 40px;
        place-items: center;
        flex: 0 0 auto;
        border-radius: 12px;
        color: var(--fo-primary-dark);
        background: var(--fo-primary-soft);
      }

      mat-dialog-content {
        max-height: min(68vh, 660px);
        padding: 8px 24px 4px;
      }

      .fo-form-section {
        padding: 16px 0 4px;
      }

      .fo-form-section + .fo-form-section {
        margin-top: 8px;
        border-top: 1px solid var(--fo-border);
      }

      .fo-form-section__heading {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 14px;
      }

      .fo-form-section__heading mat-icon {
        margin-top: 1px;
        color: var(--fo-primary-dark);
      }

      .fo-form-section__heading h3 {
        margin: 0;
        color: var(--fo-text-primary);
        font-size: 15px;
        line-height: 21px;
        font-weight: 700;
      }

      .fo-form-section__heading p {
        margin: 2px 0 0;
        color: var(--fo-text-secondary);
        font-size: 12px;
        line-height: 17px;
      }

      .fo-form-grid {
        align-items: start;
        gap: 4px 16px;
      }

      .fo-form-grid mat-form-field {
        min-width: 0;
      }

      .fo-field-compact {
        max-width: 180px;
      }

      textarea {
        resize: vertical;
        min-height: 54px;
      }

      mat-dialog-actions {
        min-height: 68px;
        padding: 12px 24px 20px;
        border-top: 1px solid var(--fo-border);
      }

      mat-dialog-actions mat-spinner {
        display: inline-block;
        margin: 0 38px 0 4px;
      }

      @media (max-width: 600px) {
        .fo-site-dialog__heading,
        mat-dialog-content,
        mat-dialog-actions {
          padding-left: 16px;
          padding-right: 16px;
        }

        .fo-form-grid {
          grid-template-columns: 1fr;
        }

        .fo-field-compact {
          max-width: none;
        }
      }
    `,
  ],
})
export class SiteFormDialogComponent implements OnInit {
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly isEdit = !!this.data.site;
  readonly clients = signal<Client[]>([]);

  readonly form = this.fb.group({
    clientId: [this.data.site?.clientId ?? this.data.clientId ?? '', [Validators.required]],
    name: [this.data.site?.name ?? '', [Validators.required, Validators.maxLength(150)]],
    description: [this.data.site?.description ?? ''],
    addressLine: [this.data.site?.addressLine ?? ''],
    city: [this.data.site?.city ?? ''],
    state: [this.data.site?.state ?? ''],
    postalCode: [this.data.site?.postalCode ?? ''],
    latitude: [this.data.site?.latitude ?? null],
    longitude: [this.data.site?.longitude ?? null],
    contactName: [this.data.site?.contactName ?? ''],
    contactPhone: [this.data.site?.contactPhone ?? ''],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly sitesService: SitesService,
    private readonly clientsService: ClientsService,
    private readonly dialogRef: MatDialogRef<SiteFormDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SiteFormDialogData,
  ) {}

  ngOnInit(): void {
    if (this.data.clientId) {
      this.form.controls.clientId.disable();
    }
    this.clientsService.list({ size: 200, sort: 'name,asc', status: 'ACTIVE' }).subscribe({
      next: (page) => this.clients.set(page.content),
      error: () => this.clients.set([]),
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    const raw = this.form.getRawValue();
    const payload = {
      clientId: raw.clientId!,
      name: raw.name!,
      description: raw.description || undefined,
      addressLine: raw.addressLine || undefined,
      city: raw.city || undefined,
      state: raw.state || undefined,
      postalCode: raw.postalCode || undefined,
      latitude: raw.latitude ?? undefined,
      longitude: raw.longitude ?? undefined,
      contactName: raw.contactName || undefined,
      contactPhone: raw.contactPhone || undefined,
      version: this.data.site?.version,
    };

    const request$ = this.isEdit
      ? this.sitesService.update(this.data.site!.id, payload)
      : this.sitesService.createForClient(raw.clientId!, payload);

    request$.subscribe({
      next: (site) => {
        this.saving.set(false);
        this.dialogRef.close(site);
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(extractErrorMessage(err));
      },
    });
  }
}
