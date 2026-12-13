import type { Metadata } from 'next';
import './tailwind.css';
import './globals.css';
import '@fontsource-variable/nunito';
import '@fontsource-variable/fredoka';
import './typography.css';
import './theme.css';
import { ThemeProvider } from './theme-provider';

export const metadata: Metadata = {
  title: 'Code Labs | Little minds. Big ideas.',
  description: 'A creative learning journey for curious kids, from playful first steps to real code.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><ThemeProvider>{children}</ThemeProvider></body></html>;
}
