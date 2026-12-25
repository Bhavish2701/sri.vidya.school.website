const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');

describe('33 - Sub Admin Settings & Security Suite', () => {
  let fixtures;
  let primarySessionId;

  beforeAll(async () => {
    fixtures = await seedBaseUsers();
  });

  it('Retrieves account security, notification & language defaults, active session, and permission matrix', async () => {
    const res = await request(app)
      .get('/api/v1/management/settings-security')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .set('x-session-id', 'SES-OFFICE-PRIMARY');

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.currentSessionId).toBe('SES-OFFICE-PRIMARY');
    expect(data.languagePreference).toBe('en-IN');
    expect(data.notificationPreferences.inApp).toBe(true);
    expect(data.activeSessions.length).toBe(1);
    expect(data.activeSessions[0].isCurrent).toBe(true);
    expect(data.accessAndPermissions.role).toBe('OFFICE');
    expect(data.accessAndPermissions.flags.isExecutiveAuthority).toBe(false);
    expect(data.accessAndPermissions.reportExportRights.length).toBe(8);
    primarySessionId = data.currentSessionId;
  });

  it('Updates notification preferences, language preference, and account security controls', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/management/settings-security')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        languagePreference: 'te-IN',
        notificationPreferences: {
          sms: true,
          digestFrequency: 'DAILY',
          feeAlerts: false,
        },
        securitySettings: {
          twoFactorEnabled: true,
          loginAlerts: true,
          sessionTimeoutMinutes: 60,
        },
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.languagePreference).toBe('te-IN');
    expect(patchRes.body.data.notificationPreferences.sms).toBe(true);
    expect(patchRes.body.data.notificationPreferences.digestFrequency).toBe('DAILY');
    expect(patchRes.body.data.notificationPreferences.feeAlerts).toBe(false);
    expect(patchRes.body.data.accountSecurity.twoFactorEnabled).toBe(true);
    expect(patchRes.body.data.accountSecurity.sessionTimeoutMinutes).toBe(60);
  });

  it('Tracks multiple active sessions, revokes individual and other sessions, and updates passwordChangedAt', async () => {
    // Register a second session
    const secondRes = await request(app)
      .get('/api/v1/management/settings-security')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .set('x-session-id', 'SES-SECOND-LAPTOP');
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data.activeSessions.length).toBe(2);

    // Revoke second session individually
    const revOne = await request(app)
      .delete('/api/v1/management/settings-security/sessions/SES-SECOND-LAPTOP')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(revOne.status).toBe(200);
    expect(revOne.body.data.activeSessions.length).toBe(1);

    // Add third session then revoke-others keeping primarySessionId
    await request(app)
      .get('/api/v1/management/settings-security')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .set('x-session-id', 'SES-THIRD-TABLET');

    const revOthers = await request(app)
      .post('/api/v1/management/settings-security/sessions/revoke-others')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({ keepSessionId: primarySessionId });
    expect(revOthers.status).toBe(200);
    expect(revOthers.body.data.activeSessions.length).toBe(1);
    expect(revOthers.body.data.activeSessions[0].sessionId).toBe(primarySessionId);

    // Change password updates passwordChangedAt
    const pwdRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        currentPassword: 'Test@1234',
        newPassword: 'Updated@5678',
        confirmPassword: 'Updated@5678',
      });
    expect(pwdRes.status).toBe(200);

    const checkRes = await request(app)
      .get('/api/v1/management/settings-security')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(checkRes.body.data.accountSecurity.passwordChangedAt).toBeTruthy();

    // Non-admin role denied
    const denied = await request(app)
      .get('/api/v1/management/settings-security')
      .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
    expect(denied.status).toBe(403);
  });
});
