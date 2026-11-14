const STATUS = {
  ytDlp: true,
  ytdlp: true,
  ffmpeg: false,
  percent: 100,
  step: 'done',
  error: '',
  progress: { status: 'done', tool: '', percent: 100, error: '' },
};

module.exports = {
  toolsStatus: () => STATUS,
  checkStatus: () => STATUS,
  ensureTools: async () => STATUS,
  updateYtDlpIfManaged: async () => {},
  installYtDlp: async () => { throw new Error('yt-dlp is not available on Android'); },
  installFfmpeg: async () => { throw new Error('ffmpeg is not available on Android'); },
  expectedHash: () => null,
  ytDlpAsset: () => null,
  ffmpegAsset: () => null,
  tryWingetInstall: async () => false,
  safeMoveBinary: async () => false,
};
