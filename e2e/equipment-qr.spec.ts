import { expect, test } from '@playwright/test';
import { API_BASE_URL, cleanupScenario, createScenario, uiLogin } from './support/real-api';

test.setTimeout(120_000);

async function selectEquipmentSite(
  page: import('@playwright/test').Page,
  clientName: string,
  siteName: string,
): Promise<void> {
  await expect(page.getByRole('combobox', { name: 'Cliente' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Cliente' }).click();
  const clientOption = page.getByRole('option', { name: clientName, exact: true });
  await expect(clientOption).toBeVisible();
  await clientOption.click();
  await page.getByRole('combobox', { name: 'Local' }).click();
  const siteOption = page.getByRole('option', { name: siteName, exact: true });
  await expect(siteOption).toBeVisible();
  await siteOption.click();
}

async function openEquipmentPage(page: import('@playwright/test').Page): Promise<void> {
  const clientsResponse = page.waitForResponse(
    (response) => response.url().includes('/api/v1/clients?') && response.status() === 200,
  );
  await page.goto('/app/equipment');
  await clientsResponse;
}

test('cria equipamento pela tela, gera QR, persiste e visualiza a imagem', async ({
  page,
  request,
}) => {
  const scenario = await createScenario(request, `E2E equipment QR ${Date.now()}`);
  const equipmentName = `${scenario.inspection.title} equipment`;
  let createdEquipmentId: string | undefined;

  try {
    await uiLogin(page, 'ADMIN');
    await openEquipmentPage(page);
    await selectEquipmentSite(page, scenario.client.name, scenario.site.name);

    await page.getByRole('button', { name: 'Novo equipamento' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nome do equipamento').fill(equipmentName);
    await dialog.getByLabel('Nº de patrimônio').fill(`E2E-${Date.now()}`);
    await expect(dialog.getByText('Deixe vazio para gerar automaticamente')).toBeVisible();
    await dialog.getByRole('button', { name: 'Salvar' }).click();

    await expect(page.getByText('Equipamento criado com sucesso.')).toBeVisible();
    const row = page.getByRole('row').filter({ hasText: equipmentName });
    await expect(row).toBeVisible();
    const qrCode = (await row.getByRole('cell').nth(2).innerText()).trim();
    expect(qrCode).toMatch(/^EQ-[A-F0-9]{12}$/);

    const equipmentPage = await request.get(
      `${API_BASE_URL}/sites/${scenario.site.id}/equipment?page=0&size=100`,
      { headers: { Authorization: `Bearer ${scenario.admin.accessToken}` } },
    );
    expect(equipmentPage.ok()).toBeTruthy();
    const equipmentList = (await equipmentPage.json()) as {
      content: Array<{ id: string; name: string; qrCode: string }>;
    };
    const created = equipmentList.content.find((equipment) => equipment.name === equipmentName);
    expect(created?.qrCode).toBe(qrCode);
    createdEquipmentId = created?.id;
    expect(createdEquipmentId).toBeTruthy();

    await row.getByRole('button', { name: `Abrir ações do equipamento ${equipmentName}` }).click();
    await page.getByRole('menuitem', { name: 'Visualizar QR Code' }).click();
    const qrDialog = page.getByRole('dialog');
    await expect(qrDialog.getByText('QR Code do equipamento')).toBeVisible();
    await expect(qrDialog.getByText(qrCode, { exact: true })).toBeVisible();
    await expect(qrDialog.locator('img')).toHaveAttribute(
      'alt',
      `QR Code do equipamento ${equipmentName}`,
    );
    await qrDialog.getByRole('button', { name: 'Fechar' }).click();

    const qrSearch = page.locator('input[formcontrolname="qrCode"]');
    await qrSearch.fill(qrCode);
    await qrSearch.press('Enter');
    await expect(page.getByRole('row').filter({ hasText: equipmentName })).toBeVisible();

    await page.reload();
    await qrSearch.fill(qrCode);
    await qrSearch.press('Enter');
    await expect(page.getByRole('row').filter({ hasText: equipmentName })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: qrCode })).toBeVisible();
  } finally {
    if (createdEquipmentId) {
      const response = await request.patch(
        `${API_BASE_URL}/equipment/${createdEquipmentId}/status`,
        {
          headers: { Authorization: `Bearer ${scenario.admin.accessToken}` },
          data: { status: 'DECOMMISSIONED' },
        },
      );
      expect([200, 409]).toContain(response.status());
    }
    await cleanupScenario(request, scenario);
  }
});

test('exibe conflito quando a criação usa QR Code já cadastrado', async ({ page, request }) => {
  const scenario = await createScenario(request, `E2E duplicate QR ${Date.now()}`);
  try {
    await uiLogin(page, 'ADMIN');
    await openEquipmentPage(page);
    await selectEquipmentSite(page, scenario.client.name, scenario.site.name);
    await page.getByRole('button', { name: 'Novo equipamento' }).click();

    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nome do equipamento').fill(`Duplicate QR ${Date.now()}`);
    await dialog.getByLabel('Código QR').fill(scenario.equipment.name);
    // O valor abaixo é substituído pelo QR real do equipamento existente antes do submit.
    const existingEquipmentResponse = await request.get(
      `${API_BASE_URL}/sites/${scenario.site.id}/equipment?page=0&size=100`,
      { headers: { Authorization: `Bearer ${scenario.admin.accessToken}` } },
    );
    const existingEquipmentPage = (await existingEquipmentResponse.json()) as {
      content: Array<{ qrCode: string }>;
    };
    const existingQr = existingEquipmentPage.content[0].qrCode;
    await dialog.getByLabel('Código QR').fill(existingQr);
    await dialog.getByRole('button', { name: 'Salvar' }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/já está atribuído|already assigned/);
  } finally {
    await cleanupScenario(request, scenario);
  }
});
