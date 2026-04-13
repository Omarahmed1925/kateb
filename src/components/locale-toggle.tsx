'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

export function LocaleToggle() {
  const [locale, setLocale] = useState<'en' | 'ar'>('en');

  useEffect(() => {
    const stored = localStorage.getItem('locale') as 'en' | 'ar' | null;
    if (stored) {
      setLocale(stored);
      document.documentElement.lang = stored;
      document.documentElement.dir = stored === 'ar' ? 'rtl' : 'ltr';
    }
  }, []);

  const toggleLocale = () => {
    const newLocale = locale === 'en' ? 'ar' : 'en';
    setLocale(newLocale);
    localStorage.setItem('locale', newLocale);
    document.documentElement.lang = newLocale;
    document.documentElement.dir = newLocale === 'ar' ? 'rtl' : 'ltr';
    window.location.reload(); // Reload to apply translations
  };

  return (
    <Button
      onClick={toggleLocale}
      variant="outline"
      size="icon"
      className="rounded-xl w-10 h-10"
      title={locale === 'en' ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}
    >
      <span className="text-lg font-bold">
        {locale === 'en' ? 'ع' : 'E'}
      </span>
    </Button>
  );
}
