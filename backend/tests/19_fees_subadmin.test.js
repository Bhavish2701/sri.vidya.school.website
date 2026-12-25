const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { Fee } = require('../src/models/fee.model');
const FeeStructure = require('../src/models/feeStructure.model');
const { Payment } = require('../src/models/payment.model');
const { Receipt } = require('../src/models/receipt.model');
const { FeeCategory } = require('../src/models/feeCategory.model');
const { FeeApprovalRequest } = require('../src/models/feeApprovalRequest.model');

describe('19 - Sub Admin Fees & Receipts Suite', () => {
  let fixtures;
  let student1Id;
  let categoryId;
  let structureId;
  let ledgerId;
  let upiPaymentId;
  let receiptNumber;
  let adjustmentReqId;
  let refundReqId;
  let structureChangeReqId;

  beforeAll(async () => {
    await resetCollections(Fee, FeeStructure, Payment, Receipt, FeeCategory, FeeApprovalRequest);
    fixtures = await seedBaseUsers();
    student1Id = fixtures.students.studentDoc1._id.toString();
  });

  describe('1. Fee Category Management', () => {
    it('Sub Admin (OFFICE) loads auto-seeded categories and can create/update a category', async () => {
      const listRes = await request(app)
        .get('/api/v1/fees/categories')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.categories.length).toBeGreaterThanOrEqual(6);

      const createRes = await request(app)
        .post('/api/v1/fees/categories')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          code: 'FEE-SPT',
          name: 'Sports & Athletics Fee',
          frequency: 'ANNUAL',
          defaultAmount: 2000,
          isRefundable: false,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.category.code).toBe('FEE-SPT');
      categoryId = createRes.body.data.category._id;

      const patchRes = await request(app)
        .patch(`/api/v1/fees/categories/${categoryId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ defaultAmount: 2500, status: 'ACTIVE' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.category.defaultAmount).toBe(2500);
    });

    it('Sub Admin (OFFICE) CANNOT delete a fee category (403 Forbidden)', async () => {
      const res = await request(app)
        .delete(`/api/v1/fees/categories/${categoryId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(res.status).toBe(403);
    });
  });

  describe('2. Fee Structure Creation & Modification Governance', () => {
    it('Sub Admin (OFFICE) can create an initial class fee structure', async () => {
      const res = await request(app)
        .post('/api/v1/fees/structures')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          name: 'Class 10 Annual Package',
          class: '10',
          academicYear: '2026-2027',
          term: 'Annual',
          tuitionFee: 30000,
          labFee: 5000,
          examinationFee: 2000,
          totalAmount: 37000,
          dueDate: '2026-12-31',
        });

      expect(res.status).toBe(201);
      structureId = res.body.data.structure._id;
      expect(res.body.data.structure.totalAmount).toBe(37000);
    });

    it('Sub Admin (OFFICE) CANNOT directly overwrite or edit an active fee structure (403 APPROVAL_REQUIRED)', async () => {
      const postDup = await request(app)
        .post('/api/v1/fees/structures')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          name: 'Class 10 Revised Package',
          class: '10',
          academicYear: '2026-2027',
          term: 'Annual',
          tuitionFee: 40000,
          totalAmount: 40000,
          dueDate: '2026-12-31',
        });

      expect(postDup.status).toBe(403);
      expect(postDup.body.code).toBe('APPROVAL_REQUIRED');

      const directPatch = await request(app)
        .patch(`/api/v1/fees/structures/${structureId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ tuitionFee: 32000, totalAmount: 39000 });

      expect(directPatch.status).toBe(403);
    });
  });

  describe('3. Assign Student Fee, Record Payments, Receipt & Verification', () => {
    it('Sub Admin assigns fee ledger and collects Cash (VERIFIED) + UPI (PENDING_VERIFICATION) payments', async () => {
      const assignRes = await request(app)
        .post('/api/v1/fees/assign')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: student1Id,
          feeStructureId: structureId,
          academicYear: '2026-2027',
          term: 'Annual',
        });

      expect(assignRes.status).toBe(201);
      ledgerId = assignRes.body.data.fee._id;
      expect(assignRes.body.data.fee.dueAmount).toBe(37000);

      // 1st payment: CASH (auto-VERIFIED)
      const cashRes = await request(app)
        .post('/api/v1/fees/record-payment')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          feeId: ledgerId,
          amount: 10000,
          paymentMethod: 'CASH',
          remarks: 'Counter cash installment 1',
        });

      expect([200, 201]).toContain(cashRes.status);
      expect(cashRes.body.data.verificationStatus).toBe('VERIFIED');
      expect(cashRes.body.data.remainingDue).toBe(27000);

      // 2nd payment: UPI (defaults to PENDING_VERIFICATION)
      const upiRes = await request(app)
        .post('/api/v1/fees/record-payment')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          feeId: ledgerId,
          amount: 12000,
          paymentMethod: 'UPI',
          transactionRef: 'UTR9988776655',
          remarks: 'PhonePe parent transfer',
        });

      expect([200, 201]).toContain(upiRes.status);
      expect(upiRes.body.data.verificationStatus).toBe('PENDING_VERIFICATION');
      expect(upiRes.body.data.remainingDue).toBe(15000);
      upiPaymentId = upiRes.body.data.payment._id;
      receiptNumber = upiRes.body.data.receiptNumber;
    });

    it('Retrieves generated official Receipt, Pending Balances, Payment History & Verifies UPI payment', async () => {
      const receiptRes = await request(app)
        .get(`/api/v1/payments/receipts/${receiptNumber}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(receiptRes.status).toBe(200);
      const rcpt = receiptRes.body.data.receipt || receiptRes.body.data;
      expect(rcpt.receiptNumber).toBe(receiptNumber);
      expect(rcpt.amountPaid).toBe(12000);

      const pendingRes = await request(app)
        .get('/api/v1/fees/pending')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(pendingRes.status).toBe(200);
      expect(pendingRes.body.data.totalPendingAmount).toBe(15000);

      const histRes = await request(app)
        .get('/api/v1/payments/history?verificationStatus=PENDING_VERIFICATION')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(histRes.status).toBe(200);
      expect(histRes.body.data.payments.length).toBe(1);
      expect(histRes.body.data.payments[0]._id).toBe(upiPaymentId);

      const verifyRes = await request(app)
        .patch(`/api/v1/fees/payments/${upiPaymentId}/verify`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ verificationStatus: 'VERIFIED', remarks: 'Matched in ICICI bank feed' });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.payment.verificationStatus).toBe('VERIFIED');
    });

    it('Generates Fee Collection Report across payment modes and classes', async () => {
      const repRes = await request(app)
        .get('/api/v1/fees/reports?academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(repRes.status).toBe(200);
      expect(repRes.body.data.summary.totalBilled).toBe(37000);
      expect(repRes.body.data.summary.totalCollected).toBe(22000);
      expect(repRes.body.data.summary.totalOutstanding).toBe(15000);
      expect(repRes.body.data.byPaymentMode.length).toBe(2);
    });
  });

  describe('4. Higher-Level Approval Workflow (Refunds, Adjustments & Structure Changes)', () => {
    it('Sub Admin submits Financial Adjustment, Refund & Structure Change requests; Sub Admin CANNOT approve (403)', async () => {
      const adjRes = await request(app)
        .post('/api/v1/fees/approvals')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          requestType: 'FINANCIAL_ADJUSTMENT',
          studentId: student1Id,
          feeId: ledgerId,
          adjustmentType: 'CONCESSION',
          amount: 5000,
          reason: 'Merit scholarship concession approved by committee',
        });
      expect(adjRes.status).toBe(201);
      adjustmentReqId = adjRes.body.data.request._id;

      const refRes = await request(app)
        .post('/api/v1/fees/approvals')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          requestType: 'REFUND',
          studentId: student1Id,
          feeId: ledgerId,
          paymentId: upiPaymentId,
          amount: 2000,
          reason: 'Duplicate lab fee excess collection',
        });
      expect(refRes.status).toBe(201);
      refundReqId = refRes.body.data.request._id;

      const structRes = await request(app)
        .post('/api/v1/fees/approvals')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          requestType: 'FEE_STRUCTURE_CHANGE',
          feeStructureId: structureId,
          amount: 39000,
          proposedChanges: { tuitionFee: 32000, totalAmount: 39000 },
          reason: 'Updated lab consumables budget',
        });
      expect(structRes.status).toBe(201);
      structureChangeReqId = structRes.body.data.request._id;

      // Sub Admin attempting to self-approve -> 403
      const illegalReview = await request(app)
        .patch(`/api/v1/fees/approvals/${adjustmentReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ decision: 'APPROVED', remarks: 'Self approve attempt' });

      expect(illegalReview.status).toBe(403);
      expect(['ACCESS_DENIED', 'HIGHER_APPROVAL_REQUIRED']).toContain(illegalReview.body.code);
    });

    it('Principal approves all 3 requests and updates Fee Ledger & Fee Structure accurately', async () => {
      // Approve ₹5000 Concession: total 37000, concession 5000, paid 22000 => due 10000
      const r1 = await request(app)
        .patch(`/api/v1/fees/approvals/${adjustmentReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ decision: 'APPROVED', remarks: 'Verified merit certificate' });
      expect(r1.status).toBe(200);
      expect(r1.body.data.request.status).toBe('APPROVED');

      // Approve ₹2000 Refund: paid becomes 20000, due becomes 12000, payment marked REFUNDED
      const r2 = await request(app)
        .patch(`/api/v1/fees/approvals/${refundReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ decision: 'APPROVED', remarks: 'Bank NEFT refund cleared' });
      expect(r2.status).toBe(200);

      const updatedLedger = await Fee.findById(ledgerId).lean();
      expect(updatedLedger.concessionAmount).toBe(5000);
      expect(updatedLedger.paidAmount).toBe(20000);
      expect(updatedLedger.dueAmount).toBe(12000);

      const refundedPay = await Payment.findById(upiPaymentId).lean();
      expect(refundedPay.status).toBe('REFUNDED');

      // Approve Structure Change: tuitionFee 32000 + labFee 5000 + exam 2000 = 39000
      const r3 = await request(app)
        .patch(`/api/v1/fees/approvals/${structureChangeReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ decision: 'APPROVED', remarks: 'Board approved revision' });
      expect(r3.status).toBe(200);

      const updatedStruct = await FeeStructure.findById(structureId).lean();
      expect(updatedStruct.tuitionFee).toBe(32000);
      expect(updatedStruct.totalAmount).toBe(39000);
    });
  });
});
