/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Language } from '../types';

export interface Translations {
  appName: string;
  skipToMain: string;
  newTask: string;
  collapseSidebar: string;
  openSidebar: string;
  closeSidebar: string;
  demoFixtures: string;
  fixture1Title: string;
  fixture2Title: string;
  fixture3Title: string;
  recentSessions: string;
  searchSessions: string;
  noSessions: string;
  noSearchMatches: string;
  deleteSession: string;
  settings: string;
  statusReady: string;
  statusPlanning: string;
  statusRunningTool: string;
  statusAwaitingApproval: string;
  readAloud: string;
  stopReading: string;
  themePaper: string;
  themeObsidian: string;
  themeHighContrast: string;
  emptyTagline: string;
  starter1: string;
  starter2: string;
  starter3: string;
  composerPlaceholder: string;
  attachFile: string;
  pasteHtmlUrl: string;
  voiceInput: string;
  voiceUnsupported: string;
  voiceListening: string;
  send: string;
  stop: string;
  removeAttachment: string;
  pastePanelTitle: string;
  pasteTabHtml: string;
  pasteTabUrl: string;
  pasteHtmlPlaceholder: string;
  pasteUrlPlaceholder: string;
  attachToTask: string;
  fetchAndAttach: string;
  fetching: string;
  cancel: string;
  summaryHeading: string;
  barriersHeading: string;
  fieldsHeading: string;
  nextStepHeading: string;
  copy: string;
  copied: string;
  retry: string;
  stoppedNotice: string;
  approvalTitle: string;
  approveAction: string;
  editFields: string;
  saveFields: string;
  approvedNotice: string;
  cancelledNotice: string;
  handoffTitle: string;
  resumeAfterStep: string;
  resumedNotice: string;
  draftTitle: string;
  draftSavedNotice: string;
  detectedFeeLabel: string;
  tier3Reason: string;
  tier4Reason: string;
  tier5DefaultInstruction: string;
  traceCompletedPrefix: string;
  stepsWord: string;
  toolsWord: string;
  settingsTitle: string;
  modelLabel: string;
  languageLabel: string;
  themeLabel: string;
  speechRateLabel: string;
  clearSessions: string;
  clearSessionsConfirm: string;
  close: string;
  footerNote: string;
}

const EN: Translations = {
  appName: 'Waymark',
  skipToMain: 'Skip to main content',
  newTask: 'New Task',
  collapseSidebar: 'Collapse sidebar',
  openSidebar: 'Open menu',
  closeSidebar: 'Close menu',
  demoFixtures: 'Live Demo Fixtures',
  fixture1Title: 'Municipal Permit Portal',
  fixture2Title: 'Arabic RTL Checkout',
  fixture3Title: 'Untagged Job PDF',
  recentSessions: 'Recent Sessions',
  searchSessions: 'Search sessions',
  noSessions: 'No saved sessions yet',
  noSearchMatches: 'No matching sessions',
  deleteSession: 'Delete session',
  settings: 'Settings',
  statusReady: 'Ready',
  statusPlanning: 'Planning',
  statusRunningTool: 'Running Tool',
  statusAwaitingApproval: 'Awaiting Approval',
  readAloud: 'Read Aloud',
  stopReading: 'Stop Reading',
  themePaper: 'Paper',
  themeObsidian: 'Obsidian',
  themeHighContrast: 'High Contrast',
  emptyTagline: 'Navigate broken web forms and untagged PDFs safely.',
  starter1: 'Audit broken municipal permit form',
  starter2: 'Check Arabic RTL checkout barriers',
  starter3: 'Extract fields from onboarding PDF',
  composerPlaceholder: 'Ask Waymark to inspect a form, HTML, or PDF...',
  attachFile: 'Attach file',
  pasteHtmlUrl: 'HTML / URL',
  voiceInput: 'Voice input',
  voiceUnsupported: 'Voice input unavailable in this browser',
  voiceListening: 'Listening...',
  send: 'Send',
  stop: 'Stop',
  removeAttachment: 'Remove attachment',
  pastePanelTitle: 'Attach HTML or URL',
  pasteTabHtml: 'Paste HTML',
  pasteTabUrl: 'Page URL',
  pasteHtmlPlaceholder: 'Paste raw HTML markup here...',
  pasteUrlPlaceholder: 'https://example.com/form',
  attachToTask: 'Attach HTML',
  fetchAndAttach: 'Fetch Page',
  fetching: 'Fetching...',
  cancel: 'Cancel',
  summaryHeading: 'Summary',
  barriersHeading: 'Detected Barriers',
  fieldsHeading: 'Required Form Fields',
  nextStepHeading: 'Next Safe Step',
  copy: 'Copy',
  copied: 'Copied',
  retry: 'Retry',
  stoppedNotice: 'Generation stopped.',
  approvalTitle: 'Human Approval Required',
  approveAction: 'Approve Action',
  editFields: 'Edit Fields',
  saveFields: 'Save Fields',
  approvedNotice: 'Approved locally. Review and submit on the target portal.',
  cancelledNotice: 'Action cancelled. No data was submitted.',
  handoffTitle: 'Manual Verification Required',
  resumeAfterStep: 'I Completed This Step — Resume',
  resumedNotice: 'Step acknowledged. You may continue safely.',
  draftTitle: 'Editable Draft Ready',
  draftSavedNotice: 'Draft saved locally. Nothing has been submitted.',
  detectedFeeLabel: 'Detected fee / surcharge',
  tier3Reason: 'Waymark prepared editable local draft entries for review before any submission.',
  tier4Reason: 'This workflow includes a final submission, payment/surcharge, or personal data commitment that requires your explicit approval before proceeding.',
  tier5DefaultInstruction: 'Complete the CAPTCHA, password, or one-time verification code directly on the target portal, then resume.',
  traceCompletedPrefix: 'Completed',
  stepsWord: 'steps',
  toolsWord: 'tools',
  settingsTitle: 'Settings',
  modelLabel: 'Gemini Model',
  languageLabel: 'Language',
  themeLabel: 'Theme',
  speechRateLabel: 'Speech Rate',
  clearSessions: 'Clear Local Sessions',
  clearSessionsConfirm: 'Confirm Clear',
  close: 'Close',
  footerNote: 'User-side guidance only. Does not modify or certify third-party sites.',
};

const AR: Translations = {
  appName: 'Waymark',
  skipToMain: 'انتقل إلى المحتوى الرئيسي',
  newTask: 'مهمة جديدة',
  collapseSidebar: 'طي القائمة',
  openSidebar: 'فتح القائمة',
  closeSidebar: 'إغلاق القائمة',
  demoFixtures: 'نماذج العرض المباشر',
  fixture1Title: 'بوابة تصاريح البلدية',
  fixture2Title: 'صفحة الدفع بالعربية',
  fixture3Title: 'ملف توظيف PDF',
  recentSessions: 'الجلسات الأخيرة',
  searchSessions: 'بحث في الجلسات',
  noSessions: 'لا توجد جلسات محفوظة',
  noSearchMatches: 'لا توجد نتائج مطابقة',
  deleteSession: 'حذف الجلسة',
  settings: 'الإعدادات',
  statusReady: 'جاهز',
  statusPlanning: 'جارٍ التخطيط',
  statusRunningTool: 'تشغيل أداة',
  statusAwaitingApproval: 'بانتظار الموافقة',
  readAloud: 'قراءة صوتية',
  stopReading: 'إيقاف القراءة',
  themePaper: 'ورقي',
  themeObsidian: 'داكن',
  themeHighContrast: 'تباين عالٍ',
  emptyTagline: 'تنقّل عبر النماذج غير المتاحة وملفات PDF بأمان.',
  starter1: 'فحص نموذج تصريح البلدية',
  starter2: 'تحليل عوائق الدفع بالعربية',
  starter3: 'استخراج حقول ملف التوظيف',
  composerPlaceholder: 'اطلب من Waymark فحص نموذج أو HTML أو PDF...',
  attachFile: 'إرفاق ملف',
  pasteHtmlUrl: 'HTML / رابط',
  voiceInput: 'إدخال صوتي',
  voiceUnsupported: 'الإدخال الصوتي غير مدعوم هنا',
  voiceListening: 'جارٍ الاستماع...',
  send: 'إرسال',
  stop: 'إيقاف',
  removeAttachment: 'إزالة المرفق',
  pastePanelTitle: 'إرفاق HTML أو رابط',
  pasteTabHtml: 'لصق HTML',
  pasteTabUrl: 'رابط صفحة',
  pasteHtmlPlaceholder: 'الصق كود HTML هنا...',
  pasteUrlPlaceholder: 'https://example.com/form',
  attachToTask: 'إرفاق HTML',
  fetchAndAttach: 'جلب الصفحة',
  fetching: 'جارٍ الجلب...',
  cancel: 'إلغاء',
  summaryHeading: 'الملخص',
  barriersHeading: 'العوائق المكتشفة',
  fieldsHeading: 'الحقول المطلوبة',
  nextStepHeading: 'الخطوة الآمنة التالية',
  copy: 'نسخ',
  copied: 'تم النسخ',
  retry: 'إعادة المحاولة',
  stoppedNotice: 'تم إيقاف التحليل.',
  approvalTitle: 'مطلوب موافقة بشرية',
  approveAction: 'الموافقة على الإجراء',
  editFields: 'تعديل الحقول',
  saveFields: 'حفظ الحقول',
  approvedNotice: 'تمت الموافقة محلياً. راجع وأرسل عبر الموقع الأصلي.',
  cancelledNotice: 'تم إلغاء الإجراء. لم تُرسل أي بيانات.',
  handoffTitle: 'مطلوب تحقق يدوي',
  resumeAfterStep: 'أتممت هذه الخطوة — استئناف',
  resumedNotice: 'تم تأكيد الخطوة. يمكنك المتابعة بأمان.',
  draftTitle: 'مسودة قابلة للتعديل',
  draftSavedNotice: 'تم حفظ المسودة محلياً. لم تُرسل أي بيانات.',
  detectedFeeLabel: 'الرسوم المكتشفة',
  tier3Reason: 'أعدّ Waymark مسودة حقول قابلة للتعديل محلياً لمراجعتها قبل أي إرسال.',
  tier4Reason: 'يتضمن هذا الإجراء إرسالاً نهائياً أو دفعاً أو رسوماً أو بيانات شخصية تتطلب موافقتك الصريحة قبل المتابعة.',
  tier5DefaultInstruction: 'أكمل اختبار CAPTCHA أو كلمة المرور أو رمز التحقق مباشرة على البوابة الأصلية ثم استأنف.',
  traceCompletedPrefix: 'اكتمل',
  stepsWord: 'خطوات',
  toolsWord: 'أدوات',
  settingsTitle: 'الإعدادات',
  modelLabel: 'نموذج Gemini',
  languageLabel: 'اللغة',
  themeLabel: 'المظهر',
  speechRateLabel: 'سرعة القراءة',
  clearSessions: 'مسح الجلسات المحلية',
  clearSessionsConfirm: 'تأكيد المسح',
  close: 'إغلاق',
  footerNote: 'إرشاد من طرف المستخدم فقط. لا يعدّل ولا يعتمد مواقع الطرف الثالث.',
};

const TA: Translations = {
  appName: 'Waymark',
  skipToMain: 'முக்கிய உள்ளடக்கத்திற்கு செல்',
  newTask: 'புதிய பணி',
  collapseSidebar: 'பக்கப்பட்டியை சுருக்கு',
  openSidebar: 'பட்டியலை திற',
  closeSidebar: 'பட்டியலை மூடு',
  demoFixtures: 'நேரடி மாதிரிகள்',
  fixture1Title: 'நகராட்சி அனுமதி தளம்',
  fixture2Title: 'அரபு RTL கட்டண பக்கம்',
  fixture3Title: 'வேலை PDF படிவம்',
  recentSessions: 'சமீபத்திய அமர்வுகள்',
  searchSessions: 'அமர்வுகளை தேடு',
  noSessions: 'சேமித்த அமர்வுகள் இல்லை',
  noSearchMatches: 'பொருந்தும் அமர்வுகள் இல்லை',
  deleteSession: 'அமர்வை நீக்கு',
  settings: 'அமைப்புகள்',
  statusReady: 'தயார்',
  statusPlanning: 'திட்டமிடுகிறது',
  statusRunningTool: 'கருவி இயங்குகிறது',
  statusAwaitingApproval: 'ஒப்புதலுக்காக காத்திருக்கிறது',
  readAloud: 'உரக்க வாசி',
  stopReading: 'வாசிப்பை நிறுத்து',
  themePaper: 'காகிதம்',
  themeObsidian: 'இருள்',
  themeHighContrast: 'அதிக மாறுபாடு',
  emptyTagline: 'அணுக இயலாத படிவங்கள் மற்றும் PDF-களை பாதுகாப்பாக வழிநடத்துங்கள்.',
  starter1: 'நகராட்சி அனுமதி படிவத்தை ஆராய்',
  starter2: 'அரபு RTL தடைகளை சரிபார்',
  starter3: 'பணியமர்த்தல் PDF புலங்களை எடு',
  composerPlaceholder: 'படிவம், HTML அல்லது PDF ஆராய கேளுங்கள்...',
  attachFile: 'கோப்பு இணை',
  pasteHtmlUrl: 'HTML / இணைப்பு',
  voiceInput: 'குரல் உள்ளீடு',
  voiceUnsupported: 'குரல் உள்ளீடு இதில் கிடைக்கவில்லை',
  voiceListening: 'கேட்கிறது...',
  send: 'அனுப்பு',
  stop: 'நிறுத்து',
  removeAttachment: 'இணைப்பை நீக்கு',
  pastePanelTitle: 'HTML அல்லது இணைப்பை சேர்',
  pasteTabHtml: 'HTML ஒட்டு',
  pasteTabUrl: 'பக்க இணைப்பு',
  pasteHtmlPlaceholder: 'HTML குறியீட்டை இங்கே ஒட்டுங்கள்...',
  pasteUrlPlaceholder: 'https://example.com/form',
  attachToTask: 'HTML சேர்',
  fetchAndAttach: 'பக்கத்தை பெறு',
  fetching: 'பெறுகிறது...',
  cancel: 'ரத்து செய்',
  summaryHeading: 'சுருக்கம்',
  barriersHeading: 'கண்டறிந்த தடைகள்',
  fieldsHeading: 'தேவையான புலங்கள்',
  nextStepHeading: 'அடுத்த பாதுகாப்பான படி',
  copy: 'நகலெடு',
  copied: 'நகலெடுக்கப்பட்டது',
  retry: 'மீண்டும் முயற்சி',
  stoppedNotice: 'நிறுத்தப்பட்டது.',
  approvalTitle: 'மனித ஒப்புதல் தேவை',
  approveAction: 'செயலை அங்கீகரி',
  editFields: 'புலங்களை திருத்து',
  saveFields: 'புலங்களை சேமி',
  approvedNotice: 'உள்ளூரில் அங்கீகரிக்கப்பட்டது. இலக்கு தளத்தில் சமர்ப்பிக்கவும்.',
  cancelledNotice: 'செயல் ரத்து செய்யப்பட்டது.',
  handoffTitle: 'நேரடி சரிபார்ப்பு தேவை',
  resumeAfterStep: 'இந்த படியை முடித்தேன் — தொடரவும்',
  resumedNotice: 'படி உறுதி செய்யப்பட்டது.',
  draftTitle: 'திருத்தக்கூடிய வரைவு தயார்',
  draftSavedNotice: 'வரைவு உள்ளூரில் சேமிக்கப்பட்டது. எதுவும் சமர்ப்பிக்கப்படவில்லை.',
  detectedFeeLabel: 'கண்டறியப்பட்ட கட்டணம்',
  tier3Reason: 'சமர்ப்பிப்பதற்கு முன் உள்ளூரில் சரிபார்க்க திருத்தக்கூடிய வரைவு புலங்கள் தயார் செய்யப்பட்டுள்ளன.',
  tier4Reason: 'இந்தச் செயலில் இறுதிச் சமர்ப்பிப்பு, கட்டணம் அல்லது தனிப்பட்ட தரவு உள்ளது; தொடர உங்கள் வெளிப்படையான ஒப்புதல் தேவை.',
  tier5DefaultInstruction: 'CAPTCHA, கடவுச்சொல் அல்லது OTP சரிபார்ப்பை நேரடியாக இலக்கு தளத்தில் முடித்துவிட்டு தொடரவும்.',
  traceCompletedPrefix: 'முடிந்தது',
  stepsWord: 'படிகள்',
  toolsWord: 'கருவிகள்',
  settingsTitle: 'அமைப்புகள்',
  modelLabel: 'Gemini மாதிரி',
  languageLabel: 'மொழி',
  themeLabel: 'தோற்றம்',
  speechRateLabel: 'வாசிப்பு வேகம்',
  clearSessions: 'அமர்வுகளை அழி',
  clearSessionsConfirm: 'அழிப்பதை உறுதி செய்',
  close: 'மூடு',
  footerNote: 'பயனர் பக்க வழிகாட்டல் மட்டுமே. பிற தளங்களை சான்றளிக்காது.',
};

export const TRANSLATIONS: Record<Language, Translations> = {
  en: EN,
  ar: AR,
  ta: TA,
};
