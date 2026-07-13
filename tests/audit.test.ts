import { describe, expect, it, vi } from 'vitest';
import * as audit from '../src/audit/usage-audit.js';
import { recordInstrumentPricingAccess } from '../src/audit/usage-audit.js';
import * as repo from '../src/db/market-data-repository.js';

describe('usage audit', () => {
  it('writes audit rows with licensed_use true for allowed access', async () => {
    const insertSpy = vi.spyOn(repo, 'insertUsageAuditLog').mockResolvedValue({
      id: 'audit-allowed',
      subscriber_id: '00000000-0000-0000-0000-000000000101',
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrument_id: '00000000-0000-0000-0000-000000000201',
      accessed_at: '2026-07-08T12:00:00+00:00',
      licensed_use: true,
    });

    const entry = await recordInstrumentPricingAccess({
      subscriberId: '00000000-0000-0000-0000-000000000101',
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrumentId: '00000000-0000-0000-0000-000000000201',
      licensedUse: true,
    });

    expect(insertSpy).toHaveBeenCalledWith({
      subscriberId: '00000000-0000-0000-0000-000000000101',
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrumentId: '00000000-0000-0000-0000-000000000201',
      licensedUse: true,
    });
    expect(entry.licensed_use).toBe(true);
  });

  it('writes audit rows with licensed_use false for denied access', async () => {
    const insertSpy = vi.spyOn(repo, 'insertUsageAuditLog').mockResolvedValue({
      id: 'audit-denied',
      subscriber_id: '00000000-0000-0000-0000-000000000105',
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrument_id: '00000000-0000-0000-0000-000000000201',
      accessed_at: '2026-07-08T12:00:00+00:00',
      licensed_use: false,
    });

    const entry = await recordInstrumentPricingAccess({
      subscriberId: '00000000-0000-0000-0000-000000000105',
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrumentId: '00000000-0000-0000-0000-000000000201',
      licensedUse: false,
    });

    expect(insertSpy).toHaveBeenCalledWith({
      subscriberId: '00000000-0000-0000-0000-000000000105',
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrumentId: '00000000-0000-0000-0000-000000000201',
      licensedUse: false,
    });
    expect(entry.licensed_use).toBe(false);
  });

  it('propagates audit write failures', async () => {
    vi.spyOn(repo, 'insertUsageAuditLog').mockRejectedValue(new Error('db unavailable'));

    await expect(
      audit.recordInstrumentPricingAccess({
        subscriberId: '00000000-0000-0000-0000-000000000101',
        endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
        instrumentId: '00000000-0000-0000-0000-000000000201',
        licensedUse: true,
      }),
    ).rejects.toThrow('db unavailable');
  });
});
