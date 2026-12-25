const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { StaffTask } = require('../src/models/staffTask.model');

describe('45 - Sub Super Admin Group J: Account (27. My Profile & 28. Settings & Security)', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let ssaUser;
  let ssaToken;

  beforeAll(async () => {
    await resetCollections(StaffTask);
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_acct_j_test',
      email: 'vp_acct_j_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Dr. Kavita Rao',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    ssaUser = await User.create({
      username: 'ssa_acct_j_test',
      email: 'ssa_acct_j_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Raghavendra Iyer',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);
  });

  describe('27. My Profile — Vice Principal Designation, Contact Details, Photo & Responsibilities', () => {
    it('Defaults SUB_SUPER_ADMIN and VICE_PRINCIPAL designation to Vice Principal with executive responsibilities', async () => {
      const res = await request(app)
        .get('/api/v1/management/profile')
        .set('Authorization', `Bearer ${ssaToken}`);

      expect(res.status).toBe(200);
      const p = res.body.data.profile;
      expect(p.fullName).toBe('Raghavendra Iyer');
      expect(p.employeeId).toMatch(/^EMP-SUB-/);
      expect(p.designation).toBe('Vice Principal');
      expect(p.department).toBe('School Administration');
      expect(p.responsibilities).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/Sub Admin Permission Governance/i),
          expect.stringMatching(/Approval Centre Oversight/i),
        ])
      );
    });

    it('Allows SUB_SUPER_ADMIN / VICE_PRINCIPAL to update contact info, photo, HR fields, and responsibilities', async () => {
      const patchRes = await request(app)
        .patch('/api/v1/management/profile')
        .set('Authorization', `Bearer ${ssaToken}`)
        .send({
          fullName: 'Raghavendra Iyer (VP)',
          employeeId: 'EMP-VP-002',
          designation: 'Vice Principal',
          department: 'Academic & Administrative Supervision',
          phone: '9848011223',
          alternateEmail: 'vp@srividya.edu.in',
          city: 'Visakhapatnam',
          avatarUrl: '/uploads/avatars/vice-principal.png',
          responsibilities: ['Leave & Certificate Approvals', 'Academic Performance Oversight'],
        });

      expect(patchRes.status).toBe(200);
      const updated = patchRes.body.data.profile;
      expect(updated.employeeId).toBe('EMP-VP-002');
      expect(updated.designation).toBe('Vice Principal');
      expect(updated.department).toBe('Academic & Administrative Supervision');
      expect(updated.phone).toBe('9848011223');
      expect(updated.avatarUrl).toBe('/uploads/avatars/vice-principal.png');
      expect(updated.responsibilities).toEqual(
        expect.arrayContaining(['Leave & Certificate Approvals', 'Academic Performance Oversight'])
      );
    });
  });

  describe('28. Settings & Security — Password, 2FA, Login Alerts, Timeout, Sessions, Notifications & Language', () => {
    it('Configures 2FA, Login Alerts, Session Timeout, Notification & Language preferences for Sub Super Admin', async () => {
      const getRes = await request(app)
        .get('/api/v1/management/settings-security')
        .set('Authorization', `Bearer ${vpToken}`)
        .set('x-session-id', 'SES-VP-DESK');

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.accountSecurity.role).toBe('VICE_PRINCIPAL');
      expect(getRes.body.data.accessAndPermissions.flags.isExecutiveAuthority).toBe(true);
      expect(getRes.body.data.activeSessions[0].sessionId).toBe('SES-VP-DESK');

      const patchRes = await request(app)
        .patch('/api/v1/management/settings-security')
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          languagePreference: 'te-IN',
          notificationPreferences: {
            inApp: true,
            email: true,
            sms: true,
            leaveAlerts: true,
            digestFrequency: 'DAILY',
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
      expect(patchRes.body.data.accountSecurity.twoFactorEnabled).toBe(true);
      expect(patchRes.body.data.accountSecurity.loginAlerts).toBe(true);
      expect(patchRes.body.data.accountSecurity.sessionTimeoutMinutes).toBe(60);
    });

    it('Tracks & revokes active sessions and supports password change with passwordChangedAt timestamp', async () => {
      await request(app)
        .get('/api/v1/management/settings-security')
        .set('Authorization', `Bearer ${vpToken}`)
        .set('x-session-id', 'SES-VP-MOBILE');

      const revRes = await request(app)
        .delete('/api/v1/management/settings-security/sessions/SES-VP-MOBILE')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(revRes.status).toBe(200);
      expect(revRes.body.data.activeSessions.some((s) => s.sessionId === 'SES-VP-MOBILE')).toBe(false);

      const pwdRes = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          currentPassword: 'Test@1234',
          newPassword: 'VpSecure@2026',
          confirmPassword: 'VpSecure@2026',
        });
      expect(pwdRes.status).toBe(200);

      const verifyRes = await request(app)
        .get('/api/v1/management/settings-security')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.accountSecurity.passwordChangedAt).toBeTruthy();
    });
  });
});
