import dayjs, { type Dayjs } from 'dayjs';
import { LuUserCheck } from 'react-icons/lu';
import { TbMoneybagPlus } from 'react-icons/tb';
import { GrDocumentLocked } from 'react-icons/gr';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Avatar from '@mui/material/Avatar';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import { alpha, useTheme } from '@mui/material/styles';
import DialogContent from '@mui/material/DialogContent';
import TableContainer from '@mui/material/TableContainer';
import TablePagination from '@mui/material/TablePagination';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import CircularProgress from '@mui/material/CircularProgress';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { fDate } from 'src/utils/format-time';
import { frappeRequest } from 'src/utils/csrf';
import { fNumber } from 'src/utils/format-number';

import { runReport } from 'src/api/reports';
import { getEmployee } from 'src/api/employees';
import { getHRDoc, getHRSettings, fetchFrappeList } from 'src/api/hr-management';
import { fetchEmployeeSkillHistory, fetchEmployeeSalaryHistory } from 'src/api/masters';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuth } from 'src/auth/auth-context';

// ----------------------------------------------------------------------

type Props = {
  open: boolean;
  onClose: () => void;
  employeeId: string | null;
};

export function EmployeeReportDetailsDialog({ open, onClose, employeeId }: Props) {
  const theme = useTheme();
  const { user } = useAuth();
  const isSystemManager = user?.roles?.includes('System Manager');

  const [currentTab, setCurrentTab] = useState<string>('details');
  const [detailSubTab, setDetailSubTab] = useState<'info' | 'salary' | 'documents' | 'history'>('info');

  const [loading, setLoading] = useState(false);
  const [attLoading, setAttLoading] = useState(false);
  const [employee, setEmployee] = useState<any>(null);
  const [bankDetails, setBankDetails] = useState<any>(null);
  const [skillHistory, setSkillHistory] = useState<any[]>([]);
  const [salaryHistory, setSalaryHistory] = useState<any[]>([]);

  const [attFromDate, setAttFromDate] = useState<Dayjs | null>(() => dayjs().startOf('month'));
  const [attToDate, setAttToDate] = useState<Dayjs | null>(() => dayjs().endOf('month'));
  const [attStatusFilter, setAttStatusFilter] = useState<string>('All');

  const [records, setRecords] = useState<{
    leaves: any[];
    assets: any[];
    attendance: any[];
    salaries: any[];
  }>({
    leaves: [],
    assets: [],
    attendance: [],
    salaries: [],
  });

  const [hrSettings, setHRSettings] = useState<any>({
    default_currency: 'INR',
    currency_symbol: '₹',
    default_locale: 'en-IN'
  });

  const [stats, setStats] = useState({
    leaves: { total: 0, approved: 0, pending: 0, rejected: 0 },
    assets: { total: 0, active: 0, returned: 0 },
    salaries: { total: 0, totalNet: 0 },
  });

  const [pgAttendance, setPgAttendance] = useState({ page: 0, rowsPerPage: 10 });
  const [pgLeaves, setPgLeaves] = useState({ page: 0, rowsPerPage: 10 });
  const [pgAssets, setPgAssets] = useState({ page: 0, rowsPerPage: 10 });
  const [pgSalaries, setPgSalaries] = useState({ page: 0, rowsPerPage: 10 });
  const [skillPage, setSkillPage] = useState(0);
  const [skillRowsPerPage, setSkillRowsPerPage] = useState(5);
  const [salaryPage, setSalaryPage] = useState(0);
  const [salaryRowsPerPage, setSalaryRowsPerPage] = useState(5);

  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const fetchAttendanceReport = useCallback(async (empFilterId: string, fromDt: Dayjs | null, toDt: Dayjs | null) => {
    if (!empFilterId || !fromDt || !toDt) return;
    if (toDt.isBefore(fromDt, 'day')) return;
    setAttLoading(true);
    try {
      const filters = {
        employee: empFilterId,
        from_date: fromDt.format('YYYY-MM-DD'),
        to_date: toDt.format('YYYY-MM-DD'),
      };
      const result = await runReport('Attendance Report', filters);
      const rows = (result?.result || []).filter((r: any) => r && r.attendance_date);
      if (isMounted.current) {
        setRecords((prev) => ({ ...prev, attendance: rows }));
      }
    } catch (error) {
      console.error('Failed to fetch attendance report:', error);
    } finally {
      if (isMounted.current) setAttLoading(false);
    }
  }, []);

  const fetchData = useCallback(async () => {
    if (!employeeId) return;

    if (isMounted.current) setLoading(true);

    try {
      const empData = await getEmployee(employeeId);
      if (isMounted.current) setEmployee(empData);

      const filterId = empData?.name || employeeId;
      const leaveFields = ['name', 'employee', 'leave_type', 'from_date', 'to_date', 'total_days', 'docstatus', 'workflow_state'];

      const defaultFrom = dayjs().startOf('month');
      const defaultTo = dayjs().endOf('month');
      if (isMounted.current) {
        setAttFromDate(defaultFrom);
        setAttToDate(defaultTo);
        setAttStatusFilter('All');
      }

      const [attendanceRes, leaves, assets, salariesData, skHistory, salHistory, bankDoc] = await Promise.all([
        runReport('Attendance Report', {
          employee: filterId,
          from_date: defaultFrom.format('YYYY-MM-DD'),
          to_date: defaultTo.format('YYYY-MM-DD'),
        }),
        fetchFrappeList('Leave Application', {
          page: 1,
          page_size: 1000,
          filters: [['employee', '=', filterId]],
          fields: leaveFields,
        }),
        fetchFrappeList('Asset Assignment', {
          page: 1,
          page_size: 1000,
          filters: [['assigned_to', '=', filterId]],
          fields: ['name', 'asset_name', 'assigned_on', 'returned_on'],
        }),
        fetchFrappeList('Salary Slip', {
          page: 1,
          page_size: 1000,
          filters: [['employee', '=', filterId]],
          fields: ['name', 'pay_period_start', 'pay_period_end', 'grand_gross_pay', 'grand_net_pay', 'docstatus'],
        }),
        fetchEmployeeSkillHistory(filterId).catch(() => []),
        fetchEmployeeSalaryHistory(filterId).catch(() => []),
        empData?.bank_account ? getHRDoc('Bank Account', empData.bank_account).catch(() => null) : Promise.resolve(null),
      ]);

      let enrichedLeaves = leaves.data;
      if (leaves.data.length > 0) {
        enrichedLeaves = await Promise.all(
          leaves.data.map(async (l: any) => {
            try {
              const url = `/api/method/frappe.client.get?doctype=Leave Application&name=${encodeURIComponent(l.name)}`;
              const res = await frappeRequest(url);
              if (res.ok) {
                const doc = (await res.json()).message;
                return {
                  ...l,
                  ...doc,
                  mappedStatus: doc.workflow_state || l.workflow_state || '-',
                  mappedReason: doc.reson || l.reason || '-'
                };
              }
            } catch (e) {
              console.error('Deep Fetch Error for:', l.name, e);
            }
            return l;
          })
        );
      }

      if (isMounted.current) {
        setBankDetails(bankDoc || null);
        setSkillHistory(skHistory || []);
        setSalaryHistory(salHistory || []);

        const attRows = (attendanceRes?.result || []).filter((r: any) => r && r.attendance_date);
        setRecords({
          leaves: enrichedLeaves,
          assets: assets.data,
          attendance: attRows,
          salaries: salariesData.data,
        });

        const leaveStats = {
          total: enrichedLeaves.length,
          approved: enrichedLeaves.filter((l: any) => l.mappedStatus === 'Approved' || l.docstatus === 1).length,
          pending: enrichedLeaves.filter((l: any) => l.mappedStatus === 'Pending' || (l.mappedStatus !== 'Rejected' && l.docstatus === 0)).length,
          rejected: enrichedLeaves.filter((l: any) => l.mappedStatus === 'Rejected' || l.docstatus === 2).length
        };

        const assetStats = {
          total: assets.data.length,
          active: assets.data.filter((ass: any) => !ass.returned_on).length,
          returned: assets.data.filter((ass: any) => ass.returned_on).length
        };

        const salaryStats = {
          total: salariesData.data.length,
          totalNet: salariesData.data.reduce((acc: number, cur: any) => acc + (parseFloat(cur.grand_net_pay) || 0), 0)
        };

        setStats({
          leaves: leaveStats,
          assets: assetStats,
          salaries: salaryStats,
        });
      }
    } catch (error) {
      console.error('Failed to fetch employee report details:', error);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    getHRSettings().then(res => {
      if (isMounted.current) setHRSettings(res);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    const resetPagination = () => {
      const defaultState = { page: 0, rowsPerPage: 10 };
      setPgAttendance(defaultState);
      setPgLeaves(defaultState);
      setPgAssets(defaultState);
      setPgSalaries(defaultState);
      setSkillPage(0);
      setSalaryPage(0);
    };

    if (open && employeeId) {
      resetPagination();
      fetchData();
    } else {
      if (isMounted.current) {
        setEmployee(null);
        setBankDetails(null);
        setSkillHistory([]);
        setSalaryHistory([]);
        setCurrentTab('details');
        resetPagination();
      }
    }
  }, [open, employeeId, fetchData]);

  const handleAttDateRangeChange = (newFrom: Dayjs | null, newTo: Dayjs | null) => {
    setAttFromDate(newFrom);
    setAttToDate(newTo);
    setPgAttendance((prev) => ({ ...prev, page: 0 }));
    const filterId = employee?.name || employeeId;
    if (filterId && newFrom && newTo && !newTo.isBefore(newFrom, 'day')) {
      fetchAttendanceReport(filterId, newFrom, newTo);
    }
  };

  const filteredAttendance = useMemo(() => {
    if (attStatusFilter === 'All') return records.attendance;
    return records.attendance.filter((r: any) => r.status === attStatusFilter);
  }, [records.attendance, attStatusFilter]);

  const sumOvertimeMinutes = useCallback((rows: any[], field: 'official_overtime' | 'unofficial_overtime') =>
    rows.reduce((acc, row) => {
      const ot = row[field];
      if (!ot || ot === '---' || ot === '0:00' || ot === '-') return acc;
      if (typeof ot === 'string' && ot.includes(':')) {
        const parts = ot.split(':').map((p: string) => Number(p));
        const h = parts[0] || 0;
        const m = parts[1] || 0;
        return acc + (Number.isNaN(h) ? 0 : h * 60) + (Number.isNaN(m) ? 0 : m);
      }
      const num = Number(ot);
      return acc + (Number.isNaN(num) ? 0 : Math.round(num * 60));
    }, 0), []);

  const totalOtMinutes = useMemo(() => sumOvertimeMinutes(records.attendance, 'official_overtime'), [records.attendance, sumOvertimeMinutes]);
  const totalExtraOtMinutes = useMemo(() => sumOvertimeMinutes(records.attendance, 'unofficial_overtime'), [records.attendance, sumOvertimeMinutes]);
  const overtimeDisplay = `${Math.floor(totalOtMinutes / 60)}:${String(totalOtMinutes % 60).padStart(2, '0')}`;
  const extraOvertimeDisplay = `${Math.floor(totalExtraOtMinutes / 60)}:${String(totalExtraOtMinutes % 60).padStart(2, '0')}`;

  const formatReportTime = (val?: string | null) => {
    if (!val || val === '---') return '-';
    const str = String(val).trim();
    if (!str) return '-';
    const parsed = dayjs(str.includes(':') && !str.includes('-') ? `2000-01-01 ${str}` : str);
    return parsed.isValid() ? parsed.format('hh:mm A') : str;
  };

  const handleChangeTab = (event: React.SyntheticEvent, newValue: string) => {
    setCurrentTab(newValue);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={false}
      PaperProps={{
        sx: {
          width: '90vw',
          maxWidth: '1500px',
          height: '95vh',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <DialogTitle component="div" sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: (t) => `1px solid ${t.palette.divider}` }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Employee Overall Report - {employee?.employee_name || employee?.name}</Typography>
        <IconButton onClick={onClose} sx={{ color: 'text.disabled' }}>
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </DialogTitle>

      <Tabs
        value={currentTab}
        onChange={handleChangeTab}
        sx={{
          px: 3,
          bgcolor: 'background.paper',
          borderBottom: (t: any) => `1px solid ${t.palette.divider}`,
        }}
      >
        <Tab label="Employee Details" value="details" />
        <Tab label="Attendance" value="attendance" />
        <Tab label="Leave Applications" value="leaves" />
        <Tab label="Assigned Assets" value="assets" />
        <Tab label="Salary Slips" value="salaries" />
      </Tabs>

      <DialogContent sx={{ p: 3, flexGrow: 1, overflowY: 'auto', minHeight: 400 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {currentTab === 'details' && employee && (
              <Card sx={{ p: 4, overflowX: 'hidden' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {/* Header Info - Persistent */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, px: 2 }}>
                    <Avatar
                      src={employee.profile_picture || ''}
                      alt={employee.employee_name}
                      sx={{
                        width: 100,
                        height: 100,
                        borderRadius: '50%',
                        fontSize: 40,
                        fontWeight: 800,
                        bgcolor: (themeVar) => {
                          if (employee.profile_picture) return 'transparent';
                          const colors = ['#E2F0CB', '#B5EAD7', '#C7CEEA', '#FFDAC1', '#FFB7B2', '#FF9AA2'];
                          let hash = 0;
                          const name = employee.employee_name || '';
                          for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash * 31) - hash);
                          return colors[Math.abs(hash) % colors.length];
                        },
                        color: (themeVar) => {
                          const img = employee.profile_picture;
                          return img ? 'inherit' : alpha(themeVar.palette.common.black, 0.6);
                        },
                        border: (t: any) => `3px solid ${t.palette.background.paper}`,
                        boxShadow: (t: any) => `0 8px 24px ${t.palette.mode === 'light' ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.4)'}`,
                      }}
                    >
                      {employee.employee_name?.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>{employee.employee_name}</Typography>
                      {(() => {
                        const des = (employee.designation || '').trim();
                        const dep = (employee.department || '').trim();
                        const validDes = des && des !== '-';
                        const validDep = dep && dep !== '-';

                        if (!validDes && !validDep) return null;

                        const text = validDes && validDep ? `${des} at ${dep}` : (validDes ? des : dep);
                        return <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>{text}</Typography>;
                      })()}
                      <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: 'text.disabled', fontWeight: 700 }}>
                        ID: {employee.name}
                      </Typography>
                    </Box>
                    <Box sx={{ alignSelf: 'center', display: 'flex', gap: 1, alignItems: 'center' }}>
                      {employee.skill && (
                        <Label
                          variant="soft"
                          color={
                            employee.skill.toLowerCase().includes('highly')
                              ? 'success'
                              : employee.skill.toLowerCase().includes('skilled') &&
                                  !employee.skill.toLowerCase().includes('semi') &&
                                  !employee.skill.toLowerCase().includes('un')
                                ? 'info'
                                : employee.skill.toLowerCase().includes('semi')
                                  ? 'warning'
                                  : 'default'
                          }
                        >
                          {employee.skill}
                          {employee.skill_level ? ` (${employee.skill_level})` : ''}
                        </Label>
                      )}
                      <Label
                        variant="soft"
                        color={employee.status === 'Active' ? 'success' : employee.status === 'Left' ? 'warning' : 'error'}
                      >
                        {employee.status}
                      </Label>
                    </Box>
                  </Box>

                  <Tabs
                    value={detailSubTab}
                    onChange={(_, val) => setDetailSubTab(val)}
                    sx={{
                      px: 2,
                      borderBottom: (t: any) => `1px solid ${t.palette.divider}`,
                      '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
                      '& .MuiTab-root': {
                        py: 2,
                        minHeight: 48,
                        fontWeight: 700,
                        fontSize: '0.875rem',
                        color: 'text.secondary',
                        '&.Mui-selected': { color: 'primary.main' },
                        '& .MuiTab-iconWrapper': { mr: '10px !important' },
                      },
                    }}
                  >
                    <Tab label="Employee Info" value="info" icon={<LuUserCheck size={20} />} iconPosition="start" />
                    <Tab label="Salary Info" value="salary" icon={<TbMoneybagPlus size={20} />} iconPosition="start" />
                    <Tab label="Documents" value="documents" icon={<GrDocumentLocked size={20} />} iconPosition="start" />
                    <Tab label="History & Logs" value="history" icon={<Iconify icon="solar:history-bold" width={20} />} iconPosition="start" />
                  </Tabs>

                  <Box sx={{ px: { xs: 2, md: 3 }, pb: 3, pt: 1 }}>
                {detailSubTab === 'info' && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {/* Contact Information */}
                <Box>
                  <SectionHeader title="Contact Information" icon="solar:phone-calling-bold" />
                  <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
                    <ProfileDetailItem label="Official Email" value={employee.email} icon="solar:letter-bold" />
                    <ProfileDetailItem label="Personal Email" value={employee.personal_email} icon="solar:letter-bold" />
                    <ProfileDetailItem label="Personal Phone" value={employee.phone} icon="solar:phone-bold" />
                    <ProfileDetailItem label="Office Phone" value={employee.office_phone_number} icon="solar:phone-bold" />
                    <ProfileDetailItem label="User Login" value={employee.user} icon="solar:user-bold" />
                    <ProfileDetailItem label="Employee ID" value={employee.employee_id || employee.employeeId} icon="solar:user-id-bold" />
                  </Box>
                </Box>

                <Divider sx={{ borderStyle: 'dashed' }} />

                {/* Employment Details */}
                <Box>
                  <SectionHeader title="Employment Details" icon="solar:case-bold" />
                  <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
                    <ProfileDetailItem label="Department" value={employee.department} icon="solar:buildings-bold" />
                    <ProfileDetailItem label="Designation" value={employee.designation} icon="solar:medal-star-bold" />
                    <ProfileDetailItem label="Employee Type" value={employee.employee_type || employee.employment_type} icon="solar:user-id-bold" />
                    <ProfileDetailItem label="Skill" value={employee.skill} icon="solar:star-fall-bold" />
                    <ProfileDetailItem label="Skill Level" value={employee.skill_level} icon="solar:star-fall-bold" />
                    <ProfileDetailItem label="Production Type" value={employee.production_type} icon="solar:box-bold" />
                    <ProfileDetailItem label="Joining Date" value={employee.date_of_joining ? fDate(employee.date_of_joining, 'DD-MM-YYYY') : '-'} icon="solar:calendar-bold" />
                    {(employee.status === 'Inactive' || employee.status === 'Left' || employee.date_of_leaving) && (
                      <ProfileDetailItem label="Date of Leaving (DOL)" value={employee.date_of_leaving ? fDate(employee.date_of_leaving, 'DD-MM-YYYY') : '-'} icon="solar:calendar-bold" />
                    )}
                    <ProfileDetailItem label="Line Order" value={employee.line_order} icon="solar:settings-minimalistic-bold" />
                    <ProfileDetailItem label="Shift" value={employee.shift} icon="solar:clock-circle-bold" />
                    {(String(employee.employee_type || '').toLowerCase().includes('security') ||
                      String(employee.designation || '').toLowerCase().includes('security') ||
                      String(employee.department || '').toLowerCase().includes('security')) && (
                      <ProfileDetailItem label="Weekly Off" value={employee.weekly_off || 'Sunday'} icon="solar:calendar-bold" />
                    )}
                    <ProfileDetailItem label="Bus - Travel Route" value={employee.bus_travel_route} icon="solar:bus-bold" />
                    {employee.bus_route_point && (
                      <ProfileDetailItem label="Bus Route Point" value={employee.bus_route_point} icon="solar:map-point-bold" />
                    )}
                    <ProfileDetailItem label="Status" value={employee.status} icon="solar:info-circle-bold" />
                    {employee.salary_paid_type && (
                      <ProfileDetailItem label="Salary Paid Type" value={employee.salary_paid_type} icon="solar:wallet-money-bold" />
                    )}
                  </Box>
                </Box>

                <Divider sx={{ borderStyle: 'dashed' }} />

                {/* Personal Details */}
                <Box>
                  <SectionHeader title="Personal Details" icon="solar:user-id-bold" />
                  <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
                    <ProfileDetailItem label="Date of Birth" value={employee.dob ? fDate(employee.dob, 'DD-MM-YYYY') : '-'} icon="solar:calendar-bold" />
                    <ProfileDetailItem label="Gender" value={employee.sex} icon="solar:user-bold" />
                    <ProfileDetailItem label="Blood Group" value={employee.blood_group} icon="solar:drop-bold" />
                    <ProfileDetailItem label="Marital Status" value={employee.marital_status} icon="solar:heart-bold" />
                    <ProfileDetailItem label="Father/Husband Name" value={employee.father_husband_name} icon="solar:user-bold" />
                    <ProfileDetailItem label="Qualification" value={employee.qualification} icon="solar:diploma-bold" />
                    <ProfileDetailItem label="Aadhar Number" value={employee.aadhar_number} icon="solar:card-bold" />
                  </Box>
                </Box>

                <Divider sx={{ borderStyle: 'dashed' }} />

                {/* Location Details */}
                <Box>
                  <SectionHeader title="Location Details" icon="solar:earth-bold" />
                  <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
                    <ProfileDetailItem label="Country" value={employee.country} icon="solar:earth-bold" />
                    <ProfileDetailItem label="State" value={employee.state} icon="solar:map-point-bold" />
                    <ProfileDetailItem label="City" value={employee.city} icon="solar:map-point-bold" />
                    {employee.full_address && (
                      <Box sx={{ gridColumn: { xs: 'span 1', sm: 'span 2', md: 'span 3' } }}>
                        <ProfileDetailItem label="Full Address" value={employee.full_address} icon="solar:map-point-wave-bold" />
                      </Box>
                    )}
                    {employee.permanent_address && (
                      <ProfileDetailItem label="Permanent Address" value={employee.permanent_address} icon="solar:home-bold" />
                    )}
                    {employee.current_address && (
                      <ProfileDetailItem label="Current Address" value={employee.current_address} icon="solar:home-bold" />
                    )}
                  </Box>
                </Box>
                  </Box>
                )}

                {detailSubTab === 'salary' && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {/* Bank & Identification */}
                <Box>
                  <SectionHeader title="Bank & Identification" icon="solar:card-bold" />
                  <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, 1fr)', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
                    <ProfileDetailItem
                      label="Bank Account"
                      value={bankDetails ? `A/C Number: ${bankDetails.account_number} | Bank: ${bankDetails.bank_name}` : (employee.bank_account || employee.bank_name)}
                      icon="solar:card-bold"
                    />
                    {bankDetails?.ifsc_code && (
                      <ProfileDetailItem label="IFSC Code" value={bankDetails.ifsc_code} icon="solar:bank-bold" />
                    )}
                    {bankDetails?.branch && (
                      <ProfileDetailItem label="Branch" value={bankDetails.branch} icon="solar:map-point-bold" />
                    )}
                    <ProfileDetailItem label="PF Number" value={employee.pf_number} icon="solar:document-bold" />
                    <ProfileDetailItem label="UAN Number" value={employee.uan_number} icon="solar:card-2-bold" />
                    <ProfileDetailItem label="ESI No" value={employee.esi_no} icon="solar:health-bold" />
                    <ProfileDetailItem label="PAN Number" value={employee.pan_number} icon="solar:card-outline" />
                  </Box>
                </Box>

                <Divider sx={{ borderStyle: 'dashed' }} />

                {/* Financial Summary */}
                <Box>
                  <SectionHeader title="Financial Summary" icon="solar:wallet-money-bold" />

                  {/* CTC Card */}
                  <Box sx={{ p: 3, mb: 3, borderRadius: 2, bgcolor: (t: any) => t.palette.mode === 'light' ? 'grey.50' : 'grey.900', border: (t: any) => `1px solid ${t.palette.divider}` }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                      <Iconify icon={"solar:dollar-minimalistic-bold" as any} width={20} sx={{ color: 'primary.main' }} />
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase' }}>Cost to Company (Monthly)</Typography>
                    </Box>
                    <Typography variant="h4" sx={{ fontWeight: 800, color: 'primary.main', display: 'flex', alignItems: 'center' }}>
                      <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mr: 1, fontSize: '0.8em' }}>{hrSettings.currency_symbol}</Box>
                      {employee.ctc ? fNumber(parseFloat(employee.ctc), { locale: hrSettings.default_locale }) : '-'}
                    </Typography>
                  </Box>

                  {/* Earnings & Deductions Grid */}
                  <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: '1fr 1fr' }} gap={3} sx={{ mb: 3 }}>
                    <Box sx={{ p: 3, borderRadius: 2, bgcolor: (t: any) => t.palette.mode === 'light' ? 'success.lighter' : 'grey.900', border: (t: any) => `1px solid ${t.palette.success.light}` }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
                        <Box sx={{ width: 32, height: 32, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'success.main', color: 'white' }}>
                          <Iconify icon={"solar:chart-2-bold" as any} width={18} />
                        </Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'success.darker' }}>Earnings</Typography>
                      </Box>
                      <Stack spacing={1.5}>
                        {(employee.earnings || []).map((item: any, idx: number) => (
                          <SalaryItem key={idx} label={item.component_name} value={item.amount} hrSettings={hrSettings} />
                        ))}
                        {(!employee.earnings || employee.earnings.length === 0) && (
                          <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No earnings defined</Typography>
                        )}
                      </Stack>
                    </Box>

                    <Box sx={{ p: 3, borderRadius: 2, bgcolor: (t: any) => t.palette.mode === 'light' ? 'warning.lighter' : 'grey.900', border: (t: any) => `1px solid ${t.palette.warning.light}` }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
                        <Box sx={{ width: 32, height: 32, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'warning.main', color: 'white' }}>
                          <Iconify icon={"solar:chart-square-bold" as any} width={18} />
                        </Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'warning.darker' }}>Deductions</Typography>
                      </Box>
                      <Stack spacing={1.5}>
                        {(employee.deductions || []).map((item: any, idx: number) => (
                          <SalaryItem key={idx} label={item.component_name} value={item.amount} hrSettings={hrSettings} />
                        ))}
                        {(!employee.deductions || employee.deductions.length === 0) && (
                          <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No deductions defined</Typography>
                        )}
                      </Stack>
                    </Box>
                  </Box>

                  {/* Net Salary Summary */}
                  <Box sx={{ p: 3, borderRadius: 2, bgcolor: (t: any) => alpha(t.palette.primary.main, 0.05), border: (t: any) => `1px dashed ${alpha(t.palette.primary.main, 0.3)}` }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>Net Salary (Monthly)</Typography>
                        <Typography variant="h4" sx={{ color: 'primary.main', fontWeight: 800, display: 'flex', alignItems: 'center' }}>
                          <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mr: 1, fontSize: '0.8em' }}>{hrSettings.currency_symbol}</Box>
                          {fNumber(employee.net_salary || 0, { locale: hrSettings.default_locale })}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={4}>
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Earnings</Typography>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'success.main', display: 'flex', alignItems: 'center' }}>
                            + <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mx: 0.5 }}>{hrSettings.currency_symbol}</Box>
                            {fNumber(employee.total_earnings || 0, { locale: hrSettings.default_locale })}
                          </Typography>
                        </Box>
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Deductions</Typography>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'error.main', display: 'flex', alignItems: 'center' }}>
                            - <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mx: 0.5 }}>{hrSettings.currency_symbol}</Box>
                            {fNumber(employee.total_deductions || 0, { locale: hrSettings.default_locale })}
                          </Typography>
                        </Box>
                      </Stack>
                    </Stack>
                  </Box>
                </Box>
                  </Box>
                )}

                {detailSubTab === 'documents' && (
                <Box>
                  <SectionHeader title="Documents" icon="solar:document-bold" />
                  <Box display="grid" gap={2}>
                    {(employee.documents || []).length > 0 ? (
                      employee.documents.map((doc: any, idx: number) => (
                        <Box
                          key={idx}
                          sx={{
                            p: 2,
                            borderRadius: 1.5,
                            border: (t: any) => `1px solid ${t.palette.divider}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            '&:hover': { bgcolor: 'background.neutral' }
                          }}
                        >
                          <Stack direction="row" spacing={2} alignItems="center">
                            <Iconify icon={"solar:file-text-bold" as any} width={24} sx={{ color: 'primary.main' }} />
                            <Box>
                              <Typography variant="subtitle2">{doc.title}</Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{doc.description || 'No description'}</Typography>
                            </Box>
                          </Stack>
                          <IconButton
                            color="primary"
                            onClick={() => doc.attachment && window.open(doc.attachment)}
                            disabled={!doc.attachment}
                          >
                            <Iconify icon={"solar:download-bold" as any} />
                          </IconButton>
                        </Box>
                      ))
                    ) : (
                      <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No documents available</Typography>
                    )}
                  </Box>
                </Box>
                )}

                {detailSubTab === 'history' && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {/* Skill Progression History */}
                <Box>
                  <SectionHeader title="Skill Progression History" icon="solar:star-fall-bold" />
                  {skillHistory.length > 0 ? (
                    <TableContainer sx={{ borderRadius: 1.5, border: (t: any) => `1px solid ${t.palette.divider}`, overflow: 'hidden' }}>
                      <Table size="small">
                        <TableHead sx={{ bgcolor: (t: any) => alpha(t.palette.primary.main, 0.04) }}>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Date & Time</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Skill Transition</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Changed By</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Reason / Remarks</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {skillHistory.slice(skillPage * skillRowsPerPage, skillPage * skillRowsPerPage + skillRowsPerPage).map((h: any) => (
                            <TableRow key={h.name} hover>
                              <TableCell sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                {h.changed_at ? fDate(h.changed_at, 'DD-MM-YYYY hh:mm A') : '-'}
                              </TableCell>
                              <TableCell>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Label variant="soft" color="default" sx={{ fontWeight: 600 }}>
                                    {h.from_skill
                                      ? `${h.from_skill}${h.from_skill_level ? ` (${h.from_skill_level})` : ''}`
                                      : (h.from_skill_level || 'Not Assigned')}
                                  </Label>
                                  <Iconify icon={"solar:arrow-right-outline" as any} width={16} sx={{ color: 'text.disabled' }} />
                                  <Label variant="soft" color="info" sx={{ fontWeight: 700 }}>
                                    {h.to_skill
                                      ? `${h.to_skill}${h.to_skill_level ? ` (${h.to_skill_level})` : ''}`
                                      : (h.to_skill_level || 'Cleared')}
                                  </Label>
                                </Box>
                              </TableCell>
                              <TableCell sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                {h.changed_by_name || h.changed_by || '-'}
                              </TableCell>
                              <TableCell sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                                {h.reason || '-'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <TablePagination
                        component="div"
                        count={skillHistory.length}
                        page={skillPage}
                        onPageChange={(_, newPage) => setSkillPage(newPage)}
                        rowsPerPage={skillRowsPerPage}
                        onRowsPerPageChange={(e) => { setSkillRowsPerPage(parseInt(e.target.value, 10)); setSkillPage(0); }}
                        rowsPerPageOptions={[5, 10]}
                      />
                    </TableContainer>
                  ) : (
                    <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No skill progression history recorded yet.</Typography>
                  )}
                </Box>

                <Divider sx={{ borderStyle: 'dashed' }} />

                {/* Salary Revision History */}
                <Box>
                  <SectionHeader title="Salary Revision History" icon="solar:wallet-money-bold" />
                  {salaryHistory.length > 0 ? (
                    <TableContainer sx={{ borderRadius: 1.5, border: (t: any) => `1px solid ${t.palette.divider}`, overflow: 'hidden' }}>
                      <Table size="small">
                        <TableHead sx={{ bgcolor: (t: any) => alpha(t.palette.primary.main, 0.04) }}>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Effective Date</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>CTC Revision</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Net Salary Revision</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Changed By</TableCell>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: 'text.secondary' }}>Reason / Remarks</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {salaryHistory.slice(salaryPage * salaryRowsPerPage, salaryPage * salaryRowsPerPage + salaryRowsPerPage).map((s: any) => (
                            <TableRow key={s.name} hover>
                              <TableCell sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                {s.changed_at ? fDate(s.changed_at, 'DD-MM-YYYY hh:mm A') : '-'}
                              </TableCell>
                              <TableCell sx={{ fontWeight: 700 }}>
                                {hrSettings.currency_symbol}{fNumber(s.previous_ctc || 0, { locale: hrSettings.default_locale })} → {hrSettings.currency_symbol}{fNumber(s.new_ctc || 0, { locale: hrSettings.default_locale })}
                              </TableCell>
                              <TableCell sx={{ fontWeight: 700 }}>
                                {hrSettings.currency_symbol}{fNumber(s.previous_net_salary || 0, { locale: hrSettings.default_locale })} → {hrSettings.currency_symbol}{fNumber(s.new_net_salary || 0, { locale: hrSettings.default_locale })}
                              </TableCell>
                              <TableCell sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                {s.changed_by_name || s.changed_by || '-'}
                              </TableCell>
                              <TableCell sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                                {s.reason || '-'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <TablePagination
                        component="div"
                        count={salaryHistory.length}
                        page={salaryPage}
                        onPageChange={(_, newPage) => setSalaryPage(newPage)}
                        rowsPerPage={salaryRowsPerPage}
                        onRowsPerPageChange={(e) => { setSalaryRowsPerPage(parseInt(e.target.value, 10)); setSalaryPage(0); }}
                        rowsPerPageOptions={[5, 10]}
                      />
                    </TableContainer>
                  ) : (
                    <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No salary revision history recorded yet.</Typography>
                  )}
                </Box>
                  </Box>
                )}
                  </Box>
                </Box>
              </Card>
            )}

            {currentTab === 'attendance' && (
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {/* Attendance Report Filters */}
                  <Card sx={{ p: 2, border: (t: any) => `1px solid ${t.palette.divider}`, boxShadow: 'none' }}>
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between" flexWrap="wrap">
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        {[
                          { key: 'today', label: 'Today', from: dayjs(), to: dayjs() },
                          { key: 'yesterday', label: 'Yesterday', from: dayjs().subtract(1, 'day'), to: dayjs().subtract(1, 'day') },
                          { key: 'last7', label: 'Last 7 Days', from: dayjs().subtract(6, 'day'), to: dayjs() },
                          { key: 'thisMonth', label: 'This Month', from: dayjs().startOf('month'), to: dayjs().endOf('month') },
                          { key: 'lastMonth', label: 'Last Month', from: dayjs().subtract(1, 'month').startOf('month'), to: dayjs().subtract(1, 'month').endOf('month') },
                        ].map((p) => {
                          const isActive = Boolean(attFromDate && attToDate && attFromDate.isSame(p.from, 'day') && attToDate.isSame(p.to, 'day'));
                          return (
                            <Button
                              key={p.key}
                              size="small"
                              variant={isActive ? 'contained' : 'outlined'}
                              onClick={() => handleAttDateRangeChange(p.from, p.to)}
                            >
                              {p.label}
                            </Button>
                          );
                        })}
                      </Stack>

                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
                        <DatePicker
                          label="From Date"
                          value={attFromDate}
                          onChange={(val) => handleAttDateRangeChange(val, attToDate)}
                          format="DD-MM-YYYY"
                          slotProps={{ textField: { size: 'small', sx: { width: 155 } } }}
                        />
                        <DatePicker
                          label="To Date"
                          value={attToDate}
                          onChange={(val) => handleAttDateRangeChange(attFromDate, val)}
                          format="DD-MM-YYYY"
                          slotProps={{ textField: { size: 'small', sx: { width: 155 } } }}
                        />
                        <TextField
                          select
                          size="small"
                          label="Status"
                          value={attStatusFilter}
                          onChange={(e) => { setAttStatusFilter(e.target.value); setPgAttendance((prev) => ({ ...prev, page: 0 })); }}
                          sx={{ width: 150 }}
                        >
                          {['All', 'Present', 'Absent', 'Half Day', 'Missing', 'Holiday', 'Weekly Off'].map((st) => (
                            <MenuItem key={st} value={st}>{st}</MenuItem>
                          ))}
                        </TextField>
                      </Stack>
                    </Stack>
                  </Card>

                  {/* Attendance Report Summary Cards */}
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(5, 1fr)' } }}>
                    <SummaryCard label="Total Entries" value={records.attendance.length} icon="solar:calendar-bold" color="info" />
                    <SummaryCard label="Present" value={records.attendance.filter((d: any) => d.status === 'Present').length} icon="solar:check-circle-bold" color="success" />
                    <SummaryCard label="Absent" value={records.attendance.filter((d: any) => d.status === 'Absent').length} icon="solar:close-circle-bold" color="error" />
                    <SummaryCard label="Half Day" value={records.attendance.filter((d: any) => d.status === 'Half Day').length} icon="solar:clock-circle-bold" color="warning" />
                    <SummaryCard label="Missing" value={records.attendance.filter((d: any) => d.status === 'Missing').length} icon="solar:danger-circle-bold" color="warning" />
                  </Box>

                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: isSystemManager ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)' } }}>
                    <SummaryCard label="Holiday" value={records.attendance.filter((d: any) => d.status === 'Holiday').length} icon="solar:cup-star-bold" color="info" />
                    <SummaryCard label="Weekly Off" value={records.attendance.filter((d: any) => d.status === 'Weekly Off').length} icon="solar:calendar-mark-bold" color="info" />
                    <SummaryCard label="Overtime" value={`${overtimeDisplay} hrs`} icon="solar:stopwatch-bold" color="secondary" />
                    {isSystemManager && (
                      <SummaryCard label="Extra Overtime" value={`${extraOvertimeDisplay} hrs`} icon="solar:stopwatch-bold" color="warning" />
                    )}
                  </Box>

                  <Card sx={{ border: (t: any) => `1px solid ${t.palette.divider}`, boxShadow: 'none' }}>
                    <TableContainer sx={{ position: 'relative', overflow: 'unset' }}>
                      <Table size="medium" stickyHeader sx={{ borderCollapse: 'collapse' }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: '#f4f6f8' }}>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Date</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Day</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Shift</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Status</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>In Time</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Out Time</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Working Hours</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Overtime</TableCell>
                            {isSystemManager && (
                              <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Extra Overtime</TableCell>
                            )}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {attLoading ? (
                            <TableRow>
                              <TableCell colSpan={isSystemManager ? 9 : 8} align="center" sx={{ py: 4 }}>
                                <CircularProgress size={28} />
                              </TableCell>
                            </TableRow>
                          ) : filteredAttendance.length > 0 ? (
                            filteredAttendance
                              .slice(pgAttendance.page * pgAttendance.rowsPerPage, pgAttendance.page * pgAttendance.rowsPerPage + pgAttendance.rowsPerPage)
                              .map((att: any, idx: number) => (
                                <TableRow key={att.name || `${att.attendance_date}-${idx}`} hover>
                                  <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                                    {att.attendance_date ? fDate(att.attendance_date, 'DD-MM-YYYY') : '-'}
                                  </TableCell>
                                  <TableCell>{att.attendance_date ? dayjs(att.attendance_date).format('ddd') : '-'}</TableCell>
                                  <TableCell>{att.shift || '-'}</TableCell>
                                  <TableCell>
                                    <Label
                                      variant="soft"
                                      color={
                                        (att.status === 'Present' && 'success') ||
                                        (att.status === 'Absent' && 'error') ||
                                        ((att.status === 'Holiday' || att.status === 'Weekly Off') && 'info') ||
                                        'warning'
                                      }
                                    >
                                      {att.status || '-'}
                                    </Label>
                                  </TableCell>
                                  <TableCell>{formatReportTime(att.in_time)}</TableCell>
                                  <TableCell>{formatReportTime(att.out_time)}</TableCell>
                                  <TableCell>{att.working_hours_display || '-'}</TableCell>
                                  <TableCell>{att.official_overtime && att.official_overtime !== '0:00' ? att.official_overtime : '-'}</TableCell>
                                  {isSystemManager && (
                                    <TableCell>{att.unofficial_overtime && att.unofficial_overtime !== '0:00' ? att.unofficial_overtime : '-'}</TableCell>
                                  )}
                                </TableRow>
                              ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={isSystemManager ? 9 : 8} align="center" sx={{ py: 3 }}>
                                No attendance records found
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                    <TablePagination
                      rowsPerPageOptions={[5, 10, 25]}
                      component="div"
                      count={filteredAttendance.length}
                      rowsPerPage={pgAttendance.rowsPerPage}
                      page={pgAttendance.page}
                      onPageChange={(e, newPage) => setPgAttendance({ ...pgAttendance, page: newPage })}
                      onRowsPerPageChange={(e) => setPgAttendance({ page: 0, rowsPerPage: parseInt(e.target.value, 10) })}
                    />
                  </Card>
                </Box>
              </LocalizationProvider>
            )}

            {currentTab === 'leaves' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
                  <SummaryCard label="Total Leaves" value={stats.leaves.total} icon="solar:document-bold" color="info" />
                  <SummaryCard label="Approved" value={stats.leaves.approved} icon="solar:check-circle-bold" color="success" />
                  <SummaryCard label="Pending" value={stats.leaves.pending} icon="solar:clock-circle-bold" color="warning" />
                  <SummaryCard label="Rejected" value={stats.leaves.rejected} icon="solar:close-circle-bold" color="error" />
                </Box>

                <Card sx={{ border: (t: any) => `1px solid ${t.palette.divider}`, boxShadow: 'none' }}>
                  <TableContainer sx={{ position: 'relative', overflow: 'unset' }}>
                    <Table size="medium" stickyHeader sx={{ borderCollapse: 'collapse' }}>
                      <TableHead>
                        <TableRow sx={{ bgcolor: '#f4f6f8' }}>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Leave Type</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>From Date</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>To Date</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Total Days</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Status</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Reason</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {records.leaves.length > 0 ? (
                          records.leaves
                            .slice(pgLeaves.page * pgLeaves.rowsPerPage, pgLeaves.page * pgLeaves.rowsPerPage + pgLeaves.rowsPerPage)
                            .map((l: any) => {
                              const totalDays = l.total_days || l.total_leave_days || (l.from_date && l.to_date ? dayjs(l.to_date).diff(dayjs(l.from_date), 'day') + 1 : 0);
                              const status = l.mappedStatus || '-';
                              const reason = l.mappedReason || '-';

                              return (
                                <TableRow key={l.name}>
                                  <TableCell>{l.leave_type}</TableCell>
                                  <TableCell>{fDate(l.from_date)}</TableCell>
                                  <TableCell>{fDate(l.to_date)}</TableCell>
                                  <TableCell sx={{ fontWeight: 'bold' }}>{totalDays}</TableCell>
                                  <TableCell>
                                    <Label
                                      variant="soft"
                                      color={(status === 'Approved' && 'success') || (status === 'Rejected' && 'error') || (['Pending', 'Open'].includes(status) && 'warning') || 'default'}
                                    >
                                      {status}
                                    </Label>
                                  </TableCell>
                                  <TableCell sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {reason}
                                  </TableCell>
                                </TableRow>
                              );
                            })
                        ) : (
                          <TableRow><TableCell colSpan={6} align="center" sx={{ py: 3 }}>No leave applications found</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    rowsPerPageOptions={[5, 10, 25]}
                    component="div"
                    count={records.leaves.length}
                    rowsPerPage={pgLeaves.rowsPerPage}
                    page={pgLeaves.page}
                    onPageChange={(e, newPage) => setPgLeaves({ ...pgLeaves, page: newPage })}
                    onRowsPerPageChange={(e) => setPgLeaves({ page: 0, rowsPerPage: parseInt(e.target.value, 10) })}
                  />
                </Card>
              </Box>
            )}

            {currentTab === 'assets' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
                  <SummaryCard label="Total Assets" value={stats.assets.total} icon="solar:box-bold" color="info" />
                  <SummaryCard label="Active Assets" value={stats.assets.active} icon="solar:check-circle-bold" color="success" />
                  <SummaryCard label="Returned Assets" value={stats.assets.returned} icon="solar:backspace-bold" color="warning" />
                </Box>

                <Card sx={{ border: (t: any) => `1px solid ${t.palette.divider}`, boxShadow: 'none' }}>
                  <TableContainer sx={{ position: 'relative', overflow: 'unset' }}>
                    <Table size="medium" stickyHeader sx={{ borderCollapse: 'collapse' }}>
                      <TableHead>
                        <TableRow sx={{ bgcolor: '#f4f6f8' }}>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Asset Name</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Asset Category</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Serial Number</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Assigned On</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {records.assets.length > 0 ? (
                          records.assets
                            .slice(pgAssets.page * pgAssets.rowsPerPage, pgAssets.page * pgAssets.rowsPerPage + pgAssets.rowsPerPage)
                            .map((a: any) => (
                              <TableRow key={a.name}>
                                <TableCell>{a.asset_name}</TableCell>
                                <TableCell>{a.asset_category || '-'}</TableCell>
                                <TableCell>{a.serial_no || '-'}</TableCell>
                                <TableCell>{fDate(a.assigned_on)}</TableCell>
                                <TableCell><Label color={a.returned_on ? 'warning' : 'info'}>{a.returned_on ? 'Returned' : 'Active'}</Label></TableCell>
                              </TableRow>
                            ))
                        ) : (
                          <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3 }}>No assets assigned</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    rowsPerPageOptions={[5, 10, 25]}
                    component="div"
                    count={records.assets.length}
                    rowsPerPage={pgAssets.rowsPerPage}
                    page={pgAssets.page}
                    onPageChange={(e, newPage) => setPgAssets({ ...pgAssets, page: newPage })}
                    onRowsPerPageChange={(e) => setPgAssets({ page: 0, rowsPerPage: parseInt(e.target.value, 10) })}
                  />
                </Card>
              </Box>
            )}

            {currentTab === 'salaries' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(2, 1fr)' } }}>
                  <SummaryCard label="Total Slips" value={stats.salaries.total} icon="solar:file-text-bold" color="info" />
                  <SummaryCard
                    label="Total Net Paid"
                    value={`${hrSettings.currency_symbol}${fNumber(stats.salaries.totalNet, { locale: hrSettings.default_locale })}`}
                    icon="solar:wallet-money-bold"
                    color="success"
                  />
                </Box>

                <Card sx={{ border: (t: any) => `1px solid ${t.palette.divider}`, boxShadow: 'none' }}>
                  <TableContainer sx={{ position: 'relative', overflow: 'unset' }}>
                    <Table size="medium" stickyHeader sx={{ borderCollapse: 'collapse' }}>
                      <TableHead>
                        <TableRow sx={{ bgcolor: '#f4f6f8' }}>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Slip ID</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Period</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Gross Pay</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Net Pay</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {records.salaries.length > 0 ? (
                          records.salaries
                            .slice(pgSalaries.page * pgSalaries.rowsPerPage, pgSalaries.page * pgSalaries.rowsPerPage + pgSalaries.rowsPerPage)
                            .map((s: any) => (
                              <TableRow key={s.name}>
                                <TableCell sx={{ fontWeight: 700, color: 'primary.main' }}>{s.name}</TableCell>
                                <TableCell>{fDate(s.pay_period_start)} - {fDate(s.pay_period_end)}</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>{hrSettings.currency_symbol}{fNumber(s.grand_gross_pay, { locale: hrSettings.default_locale })}</TableCell>
                                <TableCell sx={{ fontWeight: 800, color: 'success.main' }}>{hrSettings.currency_symbol}{fNumber(s.grand_net_pay, { locale: hrSettings.default_locale })}</TableCell>
                                <TableCell>
                                  <Label color={s.docstatus === 1 ? 'success' : 'warning'}>
                                    {s.docstatus === 1 ? 'Submitted' : 'Draft'}
                                  </Label>
                                </TableCell>
                              </TableRow>
                            ))
                        ) : (
                          <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3 }}>No salary slips found</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    rowsPerPageOptions={[5, 10, 25]}
                    component="div"
                    count={records.salaries.length}
                    rowsPerPage={pgSalaries.rowsPerPage}
                    page={pgSalaries.page}
                    onPageChange={(e, newPage) => setPgSalaries({ ...pgSalaries, page: newPage })}
                    onRowsPerPageChange={(e) => setPgSalaries({ page: 0, rowsPerPage: parseInt(e.target.value, 10) })}
                  />
                </Card>
              </Box>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SectionHeader({ title, icon, noMargin = false }: { title: string; icon: string, noMargin?: boolean }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: noMargin ? 0 : 2.5 }}>
      <Iconify icon={icon as any} width={20} sx={{ color: 'primary.main' }} />
      <Typography variant="subtitle1" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {title}
      </Typography>
    </Box>
  );
}

function ProfileDetailItem({ label, value, icon, color = 'text.primary' }: { label: string; value?: string | null; icon: string; color?: string }) {
  return (
    <Box>
      <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 700, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Iconify icon={icon as any} width={16} sx={{ color: 'text.disabled' }} />
        <Typography variant="body2" sx={{ fontWeight: 700, color }}>
          {value || '-'}
        </Typography>
      </Box>
    </Box>
  );
}

function SalaryItem({ label, value, hrSettings }: { label: string; value?: string | number | null, hrSettings: any }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center' }}>
        <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mr: 0.5, fontSize: '0.9em', color: 'text.primary' }}>{hrSettings.currency_symbol}</Box>
        {value ? fNumber(parseFloat(value.toString()), { locale: hrSettings.default_locale }) : '-'}
      </Typography>
    </Box>
  );
}

function SummaryCard({ label, value, icon, color }: { label: string; value: string | number; icon: string; color: string }) {
  const theme = useTheme();

  const getIndicatorColor = (col: string) => {
    if (col === 'primary') return theme.palette.primary.main;
    if (col === 'secondary') return theme.palette.secondary.main;
    if (col === 'info') return theme.palette.info.main;
    if (col === 'success') return theme.palette.success.main;
    if (col === 'warning') return theme.palette.warning.main;
    if (col === 'error') return theme.palette.error.main;
    return theme.palette.primary.main;
  };

  const mainColor = getIndicatorColor(color);

  return (
    <Card
      sx={{
        p: 3,
        boxShadow: 'none',
        position: 'relative',
        overflow: 'hidden',
        bgcolor: alpha(mainColor, 0.04),
        border: `1px solid ${alpha(mainColor, 0.1)}`,
        transition: theme.transitions.create(['transform', 'box-shadow']),
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: `0 12px 24px -4px ${alpha(mainColor, 0.12)}`,
        },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={2.5}>
        <Box
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            display: 'flex',
            borderRadius: 1.5,
            alignItems: 'center',
            justifyContent: 'center',
            color: mainColor,
            bgcolor: alpha(mainColor, 0.1),
          }}
        >
          <Iconify icon={icon as any} width={28} />
        </Box>

        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 700, mb: 0.5 }}>
            {label}
          </Typography>
          <Typography variant="h4" sx={{ color: 'text.primary', fontWeight: 800 }}>
            {value}
          </Typography>
        </Box>
      </Stack>

      <Box
        sx={{
          top: -16,
          right: -16,
          width: 80,
          height: 80,
          opacity: 0.08,
          position: 'absolute',
          borderRadius: '50%',
          bgcolor: mainColor,
        }}
      />
    </Card>
  );
}
