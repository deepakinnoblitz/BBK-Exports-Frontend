import { CONFIG } from 'src/config-global';

import { OvertimeReportView } from 'src/sections/report/overtime/view/overtime-report-view';

// ----------------------------------------------------------------------

export default function OvertimeReportPage() {
  return (
    <>
      <title>{`Overtime Report - ${CONFIG.appName}`}</title>
      <OvertimeReportView />
    </>
  );
}
