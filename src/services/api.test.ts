import assert from 'node:assert/strict';
import test from 'node:test';

const storedValues = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storedValues.get(key) ?? null,
    setItem: (key: string, value: string) => storedValues.set(key, value),
    removeItem: (key: string) => storedValues.delete(key),
  },
});

const { api, clearAuthToken, setAuthToken } = await import('./api');
const { getBorrowingPartnerLabel, getRequesterClubId } = await import('./borrowing');
const { mapApiClub } = await import('./resources');

test('BUG-008: empty submission targets the event selector first', async () => {
  const { validateBorrowForm } = await import('./borrowing');
  const errors = validateBorrowForm({
    eventId: '', quantity: 1, purpose: '', wouldHavePurchased: null,
    pickupDate: '', expectedReturnDate: '',
  }, 2, '2026-12-30');
  assert.equal(Object.keys(errors)[0], 'eventId');
});

test('BUG-013: incoming requests keep their stored ID after the requester club is removed', () => {
  const clubs = new Map([['club-removed', { name: 'Example Club', acronym: 'EC' }]]);
  clubs.delete('club-removed');
  for (const request of [{ requesterClubId: ' club-removed ' }, { borrowerClubId: 'club-removed' }]) {
    const id = getRequesterClubId(request);
    assert.ok(id);
    assert.equal(getBorrowingPartnerLabel(clubs.get(id), id), 'club-removed');
  }
});

test('BUG-012: missing Firebase key gives actionable feedback before any network request', async (t) => {
  // tsx runs without Vite's import.meta.env injection, even with a local .env file.
  const { signIn, describeAuthError } = await import('./auth');
  const { sendPasswordResetEmail } = await import('./api');
  const fetchMock = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected request'); });
  await assert.rejects(signIn('test@example.org', 'test-only'), (error) => {
    const failure = describeAuthError(error);
    assert.equal(failure.code, 'configuration_error');
    assert.match(failure.message, /Sign-in is not configured.*Firebase Web API key/);
    return true;
  });
  await assert.rejects(sendPasswordResetEmail('test@example.org'), /Password reset is not configured/);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('API client uses the current token after switching accounts and signing out', () => {
  api.setToken('admin-token');
  setAuthToken('requester-club-token');
  assert.equal(api.getToken(), 'requester-club-token');

  clearAuthToken();
  assert.equal(api.getToken(), null);
});

test('API club mapping preserves editable profile details returned by the backend', () => {
  const club = mapApiClub({
    clubId: 'club-1',
    clubName: 'PEKOM',
    acronym: 'P',
    categoryFocus: 'Student Activity',
    description: 'Updated club description',
    storageLocation: 'UM Campus',
    contactEmail: 'contact@example.edu',
    picContactNum: '+60 12-345 6789',
    representativeName: 'Ali',
    representativeEmail: 'ali@example.edu',
    logoUrl: 'https://example.edu/logo.png',
  });

  assert.equal(club.acronym, 'P');
  assert.equal(club.categoryFocus, 'Student Activity');
  assert.equal(club.description, 'Updated club description');
  assert.equal(club.storageLocation, 'UM Campus');
  assert.equal(club.picPhone, '+60 12-345 6789');
  assert.equal(club.representativeName, 'Ali');
  assert.equal(club.representativeEmail, 'ali@example.edu');
  assert.equal(club.logoUrl, 'https://example.edu/logo.png');
});

test('borrowing request mapping accepts canonical and legacy requester club IDs', () => {
  assert.equal(
    getRequesterClubId({
      requesterClubId: ' club-current ',
      borrowerClubId: 'club-legacy',
    }),
    'club-current'
  );
  assert.equal(
    getRequesterClubId({ borrowerClubId: ' club-legacy ' }),
    'club-legacy'
  );
  assert.equal(getRequesterClubId({ requesterClubId: ' ' }), undefined);
});

test('borrowing partner labels never render an undefined club name', () => {
  assert.equal(
    getBorrowingPartnerLabel({ name: 'Robotics Engineering Community', acronym: 'REC' }, 'club-rec'),
    'REC'
  );
  assert.equal(getBorrowingPartnerLabel(undefined, 'legacy-club-ref'), 'legacy-club-ref');
  assert.equal(getBorrowingPartnerLabel(undefined), 'Unknown club');
});
