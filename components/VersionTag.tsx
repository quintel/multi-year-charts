import LocaleMessage from './LocaleMessage';
import useVersionTag from '../utils/useVersionTag';

const VersionTag = () => {
  const tag = useVersionTag();

  if (!tag) return null;

  return (
    <span className="ml-3 flex shrink-0 items-center rounded-full border border-myetm-450 px-3 py-0.5 text-sm">
      <span className="mr-2 border-r border-myetm-450 pr-2 text-[0.6875rem] font-medium uppercase tracking-wider text-myetm-400">
        <LocaleMessage id="app.version" />
      </span>
      <span className="font-semibold">{tag.charAt(0).toUpperCase() + tag.slice(1)}</span>
    </span>
  );
};

export default VersionTag;
