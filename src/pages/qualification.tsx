import { CONFIG } from 'src/config-global';

import { QualificationView } from 'src/sections/master/qualification/view';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <>
      <title>{`Qualification List - ${CONFIG.appName}`}</title>
      <QualificationView />
    </>
  );
}
