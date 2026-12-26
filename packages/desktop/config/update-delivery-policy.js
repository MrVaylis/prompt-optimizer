const { localizedNativeText } = require('./ui-locale');
const { getRepositoryInfo } = require('./update-config');

const UPDATE_DELIVERY_MODES = Object.freeze({
  IN_APP: 'in-app',
  MANUAL_RELEASE: 'manual-release',
});

const UPDATE_DELIVERY_REASONS = Object.freeze({
  MACOS_UNSIGNED: 'macos-unsigned',
});

const buildFallbackReleaseUrl = (repositoryInfo = getRepositoryInfo()) => {
  const owner = typeof repositoryInfo?.owner === 'string' ? repositoryInfo.owner.trim() : '';
  const repo = typeof repositoryInfo?.repo === 'string' ? repositoryInfo.repo.trim() : '';

  if (!owner || !repo || owner === 'unknown' || repo === 'unknown') {
    return null;
  }

  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases`;
};

const getUpdateDeliveryPolicy = ({
  platform = process.platform,
  arch = process.arch,
  repositoryInfo = getRepositoryInfo(),
} = {}) => {
  const isUnsignedMac = platform === 'darwin';

  return {
    mode: isUnsignedMac
      ? UPDATE_DELIVERY_MODES.MANUAL_RELEASE
      : UPDATE_DELIVERY_MODES.IN_APP,
    reason: isUnsignedMac ? UPDATE_DELIVERY_REASONS.MACOS_UNSIGNED : null,
    platform,
    arch,
    fallbackReleaseUrl: buildFallbackReleaseUrl(repositoryInfo),
  };
};

const isManualReleaseDelivery = (policy) =>
  policy?.mode === UPDATE_DELIVERY_MODES.MANUAL_RELEASE;

const createManualUpdateRequiredError = (operation, policy, details = {}, locale) => {
  const error = new Error(localizedNativeText(locale,
    'В этой сборке автообновление недоступно. Для обновления вручную откройте страницу выпуска.',
    '此版本不支持应用内更新。请前往发布页面手动更新。',
    '此版本不支援應用程式內更新。請前往發行頁面手動更新。',
  ));
  error.code = 'UPDATER_MANUAL_DOWNLOAD_REQUIRED';
  error.params = {
    operation,
    ...details,
    updateDelivery: policy,
  };
  return error;
};

module.exports = {
  UPDATE_DELIVERY_MODES,
  UPDATE_DELIVERY_REASONS,
  buildFallbackReleaseUrl,
  getUpdateDeliveryPolicy,
  isManualReleaseDelivery,
  createManualUpdateRequiredError,
};
