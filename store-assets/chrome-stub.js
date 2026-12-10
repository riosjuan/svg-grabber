// Stand-in for the extension API, injected into the gallery page by the render script.
// It answers the gallery's request with the sample icons in sample-icons.json.
(() => {
  window.localStorage.setItem('preview-bg', '100');
  window.localStorage.setItem('card-size', 'medium');
  window.localStorage.setItem('theme-preference', 'light');

  window.chrome = {
    runtime: {
      sendMessage: async () => {
        const response = await fetch('/sample-icons.json');
        return {
          data: await response.json(),
          sender: 'lucide.dev',
          pageUrl: 'https://lucide.dev/icons/',
          failedCount: 0,
        };
      },
    },
  };
})();
