import GradLoader from '@/components/ui/GradLoader';

/** Shown by Next.js while the page is being prepared on the server. */
export default function Loading() {
  return <GradLoader text="جارٍ تجهيز رحلتك… · Getting your journey ready" />;
}
