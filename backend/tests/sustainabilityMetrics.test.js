import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSustainabilityMetrics } from '../src/utils/sustainabilityMetrics.js';

const resources = [
  {
    resourceId: 'speaker',
    category: 'Audio Equipment',
    estimatedUnitWeight: 3,
    estimatedUnitCost: 100,
  },
  {
    resourceId: 'chairs',
    category: 'Furniture',
    estimatedUnitWeight: 2,
    estimatedUnitCost: 50,
  },
];

const requests = [
  {
    status: 'Completed',
    resourceId: 'speaker',
    ownerClubId: 'club-owner',
    requesterClubId: 'club-borrower',
    usableQuantity: 2,
    wouldHavePurchased: false,
    returnVerifiedAt: '2026-11-18T12:00:00.000Z',
  },
  {
    status: 'Completed',
    resourceId: 'chairs',
    ownerClubId: 'club-borrower',
    requesterClubId: 'club-owner',
    usableQuantity: 1,
    wouldHavePurchased: true,
    estimatedUnitWeightAtBorrowing: 4,
    estimatedUnitCostAtBorrowing: 75,
    returnVerifiedAt: '2026-10-10T12:00:00.000Z',
  },
  {
    status: 'Pending',
    resourceId: 'speaker',
    ownerClubId: 'club-owner',
    requesterClubId: 'club-borrower',
    quantity: 99,
  },
  {
    status: 'Completed',
    resourceId: 'speaker',
    ownerClubId: 'club-owner',
    requesterClubId: 'club-borrower',
    usableQuantity: 3,
    wouldHavePurchased: true,
    returnVerifiedAt: '2026-12-01T12:00:00.000Z',
  },
  {
    status: 'Completed',
    resourceId: 'speaker',
    ownerClubId: 'club-owner',
    requesterClubId: 'club-borrower',
    usableQuantity: 1,
    wouldHavePurchased: false,
    returnVerifiedAt: { toDate: () => new Date('2026-11-20T12:00:00.000Z') },
  },
  {
    status: 'Completed',
    resourceId: 'speaker',
    ownerClubId: 'club-owner',
    requesterClubId: 'club-borrower',
    usableQuantity: 1,
    wouldHavePurchased: false,
    expectedReturnDate: '2026-11-29',
    actualReturnDate: '2026-11-29',
    returnVerifiedAt: '2026-12-02T08:13:22.871Z',
    updatedAt: '2026-12-02T08:13:22.871Z',
  },
];

test('metrics derive verified reusable quantity and weight from completed requests', () => {
  const result = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    period: 'jun_nov',
  });

  assert.equal(result.completedCycles, 5);
  assert.equal(result.unitsReused, 8);
  assert.equal(result.weightReused, 25);
  assert.equal(result.expenditureAvoided, 375);
  assert.equal(result.purchaseIntentCycles, 2);
  assert.equal(result.monthlyTrend.find((item) => item.month === 'Nov').units, 4);
  assert.equal(result.monthlyTrend.find((item) => item.month === 'Oct').cycles, 1);
  assert.equal(
    result.categoryBreakdown.find((item) => item.category === 'Equipment').units,
    7
  );
});

test('metrics apply period and club filters without counting pending requests', () => {
  const result = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    period: 'q4',
  });

  assert.equal(result.completedCycles, 5);

  const unrelated = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-not-involved',
    period: 'q4',
  });
  assert.equal(unrelated.completedCycles, 0);
  assert.equal(unrelated.unitsReused, 0);
  assert.equal(unrelated.weightReused, 0);

  const fullPeriod = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    period: 'jun_nov',
  });
  assert.equal(fullPeriod.completedCycles, 5);
});

test('December records are included in full-period and Q4 metrics', () => {
  const fullPeriod = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    period: 'jun_dec',
  });

  assert.equal(fullPeriod.completedCycles, 5);
  assert.equal(fullPeriod.monthlyTrend.find((item) => item.month === 'Dec').cycles, 1);
  assert.equal(fullPeriod.monthlyTrend.find((item) => item.month === 'Dec').units, 3);

  const q4 = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    period: 'q4',
  });

  assert.equal(q4.completedCycles, 5);
  assert.equal(q4.monthlyTrend.find((item) => item.month === 'Dec').cycles, 1);

  const legacyAlias = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    period: 'jun_nov',
  });
  assert.equal(legacyAlias.completedCycles, 5);
});

test('custom inclusive month range filters metrics and monthly trend', () => {
  const result = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    startMonth: '11',
    endMonth: '12',
  });

  assert.equal(result.completedCycles, 4);
  assert.deepEqual(
    result.monthlyTrend.map(({ month }) => month),
    ['Nov', 'Dec']
  );
  assert.equal(result.monthlyTrend[0].units, 4);
  assert.equal(result.monthlyTrend[1].units, 3);
});

test('custom month range returns monthly trend in chronological order', () => {
  const result = calculateSustainabilityMetrics({
    requests,
    resources,
    clubId: 'club-owner',
    startMonth: '06',
    endMonth: '12',
  });

  assert.deepEqual(
    result.monthlyTrend.map(({ month }) => month),
    ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  );
});
