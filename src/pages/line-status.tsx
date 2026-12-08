import { CONFIG } from 'src/config-global';

import { LineStatusView } from 'src/sections/master/line-status/view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <title>{`Line Status List - ${CONFIG.appName}`}</title>
      <LineStatusView />
    </>
  );
}
