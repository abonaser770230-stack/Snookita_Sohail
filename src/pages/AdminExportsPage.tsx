import React from 'react';
import { Download } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface AdminExportsPageProps {
  onNavigate: (path: string) => void;
}

export const AdminExportsPage: React.FC<AdminExportsPageProps> = () => {
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setError('');
    try {
      const response = await authFetch('/api/exports/download-all.zip', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? 'انتهت صلاحية الجلسة أو لا تملك صلاحية التصدير. سجّل الدخول مجدداً.'
            : `تعذر تنزيل النسخة الاحتياطية (رمز الخطأ ${response.status}).`,
        );
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/zip')) {
        throw new Error('استجابة التصدير ليست ملف ZIP صالحاً؛ لم يبدأ التنزيل.');
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error('ملف التصدير فارغ؛ لم يتم تنزيل أي بيانات.');
      }

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = 'snookita-full-project.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء التصدير.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F0F2F5] flex flex-col items-center justify-center gap-4 p-6"
    >
      <button
        type="button"
        onClick={handleDownload}
        disabled={isDownloading}
        className="min-h-[60px] px-10 py-4 rounded-2xl bg-[#25D366] hover:bg-[#1FB859] disabled:opacity-60 disabled:cursor-wait active:scale-[0.99] text-[#054640] font-display font-extrabold text-lg sm:text-xl shadow-lg inline-flex items-center justify-center gap-3 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#075E54]"
      >
        <Download className="w-6 h-6 shrink-0" />
        <span>{isDownloading ? 'جارٍ تجهيز التنزيل...' : 'تحميل الكل - ZIP'}</span>
      </button>
      <p className="max-w-xl text-center text-xs text-[#54656F]">
        يتضمن هذا الملف ملفات المشروع والأصول المسموح بها، ولا يتضمن بيانات قاعدة البيانات أو ملفات الرفع الخاصة بالعملاء.
      </p>
      {error && (
        <p role="alert" className="max-w-xl text-center text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};
