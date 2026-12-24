import React, { useEffect } from 'react';

export default function App() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('v')) params.set('v', '20261222i');
    window.location.replace('/landing.html?' + params.toString() + window.location.hash);
  }, []);

  return <div className="min-h-[100svh] w-full bg-[#ded1c1]" aria-hidden="true" />;
}
