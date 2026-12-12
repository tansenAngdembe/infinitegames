import Script from "next/script";

export function isAdSenseConfigured(): boolean {
  const pubId = process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID?.trim() ?? "";
  return /^ca-pub-\d{10,20}$/.test(pubId);
}

export function getAdSensePublisherId(): string {
  return process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID?.trim() ?? "";
}

export function AdSenseScript() {
  if (!isAdSenseConfigured()) {
    return null;
  }

  const publisherId = getAdSensePublisherId();

  return (
    <Script
      id="google-adsense-script"
      async
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`}
      crossOrigin="anonymous"
    />
  );
}
