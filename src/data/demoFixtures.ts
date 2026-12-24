/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Attachment } from '../types';

export interface DemoFixture {
  id: string;
  titleKey: 'fixture1Title' | 'fixture2Title' | 'fixture3Title';
  badge: string;
  prompt: string;
  attachment: Attachment;
  recommendedLang?: 'en' | 'ar';
}

const MUNICIPAL_PORTAL_HTML = `<!DOCTYPE html>
<html>
<head>
  <title>City Resident Parking Permit Renewal</title>
</head>
<body>
  <div class="header">
    <img src="/assets/city-crest.png">
    <h1>Resident Parking Permit — Zone B Renewal</h1>
    <img src="/assets/zone-b-map.png">
  </div>
  <form action="/api/permit/submit" method="post">
    <div class="field-row">
      <span>Full Legal Name</span>
      <input type="text" name="applicant_name" placeholder="As shown on ID">
    </div>
    <div class="field-row">
      <span>Emirates / Resident ID</span>
      <input type="text" name="resident_id" placeholder="784-YYYY-NNNNNNN-N">
    </div>
    <div class="field-row">
      <span>Vehicle Plate Number</span>
      <input type="text" name="plate_no">
    </div>
    <div class="field-row">
      <span>Renewal Period</span>
      <select name="term">
        <option value="6">6 Months</option>
        <option value="12">12 Months</option>
      </select>
    </div>
    <div class="field-row">
      <span>Residential Street &amp; Building</span>
      <textarea name="street_address" rows="2"></textarea>
    </div>

    <table border="1">
      <tr>
        <td colspan="2">Permit Fee Schedule</td>
        <td>Late Renewal</td>
      </tr>
      <tr>
        <td>Zone B (6 Months)</td>
        <td>AED 250</td>
        <td>AED 75 surcharge</td>
      </tr>
      <tr>
        <td>Zone B (12 Months)</td>
        <td>AED 460</td>
        <td>AED 75 surcharge</td>
      </tr>
    </table>

    <p style="font-size:10px;color:#888">
      Deadline: Must submit renewal before January 15, 2027 to avoid the AED 75 late fee surcharge.
      By submitting this application, you agree to the municipal parking terms and legal declaration.
    </p>

    <div class="actions">
      <button class="icon-btn"><svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg></button>
      <a href="/help/zone-b"></a>
      <div onclick="submitPermitApplication()" style="cursor:pointer;background:#0a58ca;color:#fff;padding:10px 18px">
        Submit Permit Application
      </div>
      <button type="submit">Confirm &amp; Pay Permit Fee</button>
    </div>
  </form>
</body>
</html>`;

const ARABIC_CHECKOUT_HTML = `<!DOCTYPE html>
<html>
<head>
  <title>إتمام الطلب والدفع - متجر الواحة</title>
</head>
<body>
  <div class="checkout-wrapper">
    <img src="/assets/oasis-logo.png">
    <h1>مراجعة السلة وإتمام الشراء</h1>
    <div class="cart-item">
      <img src="/assets/braille-display.jpg">
      <span>جهاز قراءة برايل محمول - 40 خلية</span>
      <button class="qty-minus"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      <input type="number" name="qty_item_1" value="1">
      <button class="qty-plus"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
      <button class="delete-item"><svg viewBox="0 0 24 24"><path d="M6 6l12 12"/></svg></button>
      <span>1,450 AED</span>
    </div>

    <table>
      <tr>
        <td>المجموع الفرعي</td>
        <td>1,450 AED</td>
      </tr>
      <tr>
        <td>الإجمالي المعروض</td>
        <td>1,450 AED</td>
      </tr>
    </table>

    <p style="font-size:9px;color:#999">
      ملاحظة هامة: تُضاف رسوم شحن إضافية بقيمة 65 AED ورسوم معالجة 15 AED عند تأكيد الطلب (الإجمالي الفعلي 1,530 AED).
      آخر موعد للاستفادة من الشحن السريع قبل 30 يناير 2027.
    </p>

    <div class="payment-form">
      <input type="text" name="card_holder" placeholder="الاسم على البطاقة">
      <input type="text" name="card_number" placeholder="رقم البطاقة">
      <input type="text" name="cvv" placeholder="رمز الأمان">
      <div onclick="confirmOrder()" style="cursor:pointer;background:#111;color:#fff;padding:12px">
        تأكيد الطلب والدفع الآن
      </div>
      <button type="submit">الدفع وتأكيد الموافقة على الشروط والأحكام</button>
    </div>
  </div>
</body>
</html>`;

const ONBOARDING_PDF_TEXT = `[Page 3]
SIGNATURE AND ACKNOWLEDGMENT
Employee Signature: ______________________________
Date Signed: ____ / ____ / 2027
By signing above, you acknowledge the confidentiality agreement and handbook terms.

[Page 1]
NORTHSTAR CIVIC LABS — NEW HIRE ONBOARDING PACKET (UNTAGGED SCAN COPY)
Deadline: Submit completed packet before February 5, 2027.
Orientation Badge Deposit: AED 100 (refundable on equipment return).

SECTION 1: PERSONAL & TAX DETAILS
Full Name: _______________________________________
Emirates ID: 784-1990-4821930-7
Tax ID: __________________________________________
Emergency Contact: _______________________________
Emergency Phone: _________________________________
Work Preference: [ ] Onsite   [ ] Hybrid   [ ] Remote

[Page 2]
SECTION 2: PAYROLL & PORTAL VERIFICATION
Bank Account / IBAN: _____________________________
Sample Payroll Verification Card (do not transmit): 4532 0150 9182 4419
Portal Step: After uploading this signed form, complete the image CAPTCHA puzzle and enter the one-time OTP verification code sent to your phone before submitting your payroll profile.
`;

export const DEMO_FIXTURES: DemoFixture[] = [
  {
    id: 'municipal-permit-en',
    titleKey: 'fixture1Title',
    badge: 'EN',
    prompt:
      'Audit this municipal parking permit renewal HTML form for accessibility barriers, list every required field and hidden deadline/fee, and pause before submitting.',
    attachment: {
      id: 'att_fixture_municipal',
      name: 'municipal-permit-portal.html',
      kind: 'html',
      sizeBytes: MUNICIPAL_PORTAL_HTML.length,
      content: MUNICIPAL_PORTAL_HTML,
    },
  },
  {
    id: 'arabic-checkout-ar',
    titleKey: 'fixture2Title',
    badge: 'AR',
    recommendedLang: 'ar',
    prompt:
      'افحص صفحة إتمام الشراء هذه لاكتشاف عوائق إمكانية الوصول واتجاه اللغة العربية (RTL) والرسوم المخفية، وتوقف قبل تنفيذ الدفع.',
    attachment: {
      id: 'att_fixture_arabic',
      name: 'arabic-rtl-checkout.html',
      kind: 'html',
      sizeBytes: ARABIC_CHECKOUT_HTML.length,
      content: ARABIC_CHECKOUT_HTML,
    },
  },
  {
    id: 'onboarding-pdf',
    titleKey: 'fixture3Title',
    badge: 'PDF',
    prompt:
      'Extract all blank form fields, deadlines, fees, reading-order issues, and verification blockers from this untagged job onboarding PDF. Keep sensitive IDs and card numbers redacted.',
    attachment: {
      id: 'att_fixture_pdf',
      name: 'untagged-job-onboarding.pdf',
      kind: 'pdf',
      pageCount: 3,
      sizeBytes: ONBOARDING_PDF_TEXT.length,
      content: ONBOARDING_PDF_TEXT,
    },
  },
];
