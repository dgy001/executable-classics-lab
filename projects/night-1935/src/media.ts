type HlsInstance = import("hls.js").default;

interface MediaBinding {
  button: HTMLButtonElement;
  media: HTMLMediaElement;
  src: string;
  label: HTMLElement | null;
  hls?: HlsInstance;
}

export class ArchiveMediaController {
  private bindings: MediaBinding[] = [];

  constructor(root: ParentNode = document) {
    root.querySelectorAll<HTMLButtonElement>("[data-media-trigger]").forEach((button) => {
      const mediaId = button.dataset.mediaTrigger;
      const src = button.dataset.mediaSrc;
      if (!mediaId || !src) return;
      const media = document.getElementById(mediaId);
      if (!(media instanceof HTMLMediaElement)) return;

      const binding: MediaBinding = {
        button,
        media,
        src,
        label: button.querySelector("[data-media-label]"),
      };

      button.addEventListener("click", () => void this.toggle(binding));
      media.addEventListener("ended", () => this.setState(binding, false));
      media.addEventListener("pause", () => this.setState(binding, false));
      media.addEventListener("play", () => this.setState(binding, true));
      media.addEventListener("error", () => this.setError(binding, "媒体流暂不可用 · 已保留静态史料"));
      this.bindings.push(binding);
    });
  }

  destroy() {
    this.bindings.forEach((binding) => binding.hls?.destroy());
  }

  private async attach(binding: MediaBinding) {
    if (binding.media.src || binding.hls) return;

    if (!/\.m3u8(?:$|\?)/i.test(binding.src)) {
      binding.media.src = binding.src;
      binding.media.load();
      return;
    }

    if (binding.media.canPlayType("application/vnd.apple.mpegurl")) {
      binding.media.src = binding.src;
      return;
    }

    const { default: Hls } = await import("hls.js");
    if (Hls.isSupported()) {
      binding.hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 30,
      });
      binding.hls.loadSource(binding.src);
      binding.hls.attachMedia(binding.media);
      binding.hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        this.setError(binding, "媒体流暂不可用 · 已保留静态史料");
      });
      return;
    }

    this.setError(binding, "浏览器不支持 HLS · 已保留静态史料");
  }

  private async toggle(binding: MediaBinding) {
    this.bindings.forEach((other) => {
      if (other !== binding && !other.media.paused) other.media.pause();
    });

    await this.attach(binding);

    if (binding.media.paused) {
      try {
        await binding.media.play();
      } catch {
        this.setError(binding, "点击后仍未播放 · 已保留静态史料");
      }
    } else {
      binding.media.pause();
    }
  }

  private setState(binding: MediaBinding, playing: boolean) {
    binding.button.setAttribute("aria-pressed", String(playing));
    binding.button.classList.toggle("is-playing", playing);
    if (binding.label) {
      if (playing) {
        binding.label.textContent = "正在播放 · 再次点击暂停";
      } else if (binding.button.dataset.mediaError !== "true") {
        binding.label.textContent = "主动播放官方馆藏";
      }
    }
  }

  private setError(binding: MediaBinding, message: string) {
    binding.button.dataset.mediaError = "true";
    binding.button.setAttribute("aria-pressed", "false");
    binding.button.classList.remove("is-playing");
    if (binding.label) binding.label.textContent = message;
  }
}
