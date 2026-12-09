import dayjs from 'dayjs';
import { useSnackbar } from 'notistack';
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { LuUserCheck } from 'react-icons/lu';
import { IoMdArrowBack } from 'react-icons/io';
import { TbMoneybagPlus } from "react-icons/tb";
import { GrDocumentLocked } from "react-icons/gr";

import Tab from '@mui/material/Tab';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import { alpha } from '@mui/material/styles';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import LoadingButton from '@mui/lab/LoadingButton';
import TableContainer from '@mui/material/TableContainer';
import TablePagination from '@mui/material/TablePagination';

import { useRouter } from 'src/routes/hooks';

import { fDate } from 'src/utils/format-time';
import { fNumber } from 'src/utils/format-number';

import { COMMON_COLORS } from 'src/theme';
import { DashboardContent } from 'src/layouts/dashboard';
import { getHRDoc, getHRSettings } from 'src/api/hr-management';
import { fetchEffectiveShiftForEmployee } from 'src/api/shift-roster';
import { fetchEmployeeSkillHistory, fetchEmployeeSalaryHistory } from 'src/api/masters';
import { clearEmployeeFaceEmbedding, fetchEffectiveLineForEmployee } from 'src/api/line-roster';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';

import { SalaryHistoryDetailsDialog } from '../salary-history-details-dialog';
import { EmployeeFaceEnrollmentDialog } from '../employee-face-enrollment-dialog';

// ----------------------------------------------------------------------

export function EmployeeDetailsView() {
    const router = useRouter();
    const { enqueueSnackbar } = useSnackbar();
    const { id: employeeId } = useParams();
    const [currentTab, setCurrentTab] = useState(0);
    const [employee, setEmployee] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [bankDetails, setBankDetails] = useState<any>(null);

    const [enrollModalOpen, setEnrollModalOpen] = useState(false);
    const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
    const [removingBiometrics, setRemovingBiometrics] = useState(false);

    const handleConfirmRemoveBiometrics = async () => {
        if (!employeeId) return;
        try {
            setRemovingBiometrics(true);
            await clearEmployeeFaceEmbedding(employeeId);
            setEmployee((prev: any) => ({
                ...prev,
                face_enrolled: 0,
                face_enrolled_at: null,
                face_enrolled_image: null,
                face_descriptor: null,
                face_3d_landmarks: null,
            }));
            enqueueSnackbar('Face biometrics removed successfully.', { variant: 'success' });
            setConfirmRemoveOpen(false);
        } catch (err: any) {
            enqueueSnackbar(err.message || 'Failed to remove biometrics.', { variant: 'error' });
        } finally {
            setRemovingBiometrics(false);
        }
    };

    const [skillHistory, setSkillHistory] = useState<any[]>([]);
    const [salaryHistory, setSalaryHistory] = useState<any[]>([]);
    const [, setLoadingHistory] = useState(false);
    const [selectedSalaryHistory, setSelectedSalaryHistory] = useState<any>(null);

    const [skillPage, setSkillPage] = useState(0);
    const [skillRowsPerPage, setSkillRowsPerPage] = useState(5);
    const [salaryPage, setSalaryPage] = useState(0);
    const [salaryRowsPerPage, setSalaryRowsPerPage] = useState(5);

    const [hrSettings, setHRSettings] = useState<{ default_currency: string; currency_symbol: string; default_locale: string }>({
        default_currency: 'INR',
        currency_symbol: '₹',
        default_locale: 'en-IN'
    });

    useEffect(() => {
        getHRSettings().then(setHRSettings).catch(console.error);
    }, []);

    useEffect(() => {
        if (employeeId) {
            setLoading(true);
            Promise.all([
                getHRDoc('Employee', employeeId),
                fetchEffectiveLineForEmployee(employeeId),
                fetchEffectiveShiftForEmployee(employeeId),
            ])
                .then(([empData, effectiveLine, effectiveShift]) => {
                    // Override line_order and shift with the currently active assignments if they exist
                    let resolvedEmployee = empData;
                    if (effectiveLine) {
                        resolvedEmployee = { ...resolvedEmployee, line_order: effectiveLine };
                    }
                    if (effectiveShift) {
                        resolvedEmployee = { ...resolvedEmployee, shift: effectiveShift };
                    }
                    setEmployee(resolvedEmployee);

                    if (empData.bank_account) {
                        getHRDoc('Bank Account', empData.bank_account)
                            .then(setBankDetails)
                            .catch(console.error);
                    } else {
                        setBankDetails(null);
                    }
                })
                .catch((err) => console.error('Failed to fetch details:', err))
                .finally(() => setLoading(false));

            setLoadingHistory(true);
            Promise.all([
                fetchEmployeeSkillHistory(employeeId).then(setSkillHistory),
                fetchEmployeeSalaryHistory(employeeId).then(setSalaryHistory)
            ]).catch(console.error).finally(() => setLoadingHistory(false));
        }
    }, [employeeId]);

    const renderStatus = (status: string) => (
        <Label variant="soft" color={status === 'Active' ? 'success' : status === 'Left' ? 'warning' : 'error'}>
            {status}
        </Label>
    );

    return (
        <DashboardContent maxWidth={false} sx={{ mt: 2 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: { xs: 2, md: 3 } }}>
                <Typography variant="h4">Employee Profile</Typography>
                <Button
                    variant="outlined"
                    color="inherit"
                    startIcon={<IoMdArrowBack size={20} />}
                    onClick={() => router.push('/employee')}
                    sx={{
                        borderRadius: 1.5,
                        fontWeight: 600,
                        textTransform: 'none',
                        px: 2.5,
                        '&:hover': {
                            bgcolor: (theme) => alpha(theme.palette.text.primary, 0.04),
                            borderColor: 'text.primary',
                        }
                    }}
                >
                    Go Back
                </Button>
            </Stack>
            <Card sx={{ p: 4, overflowX: 'hidden' }}>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 10 }}>
                        <Iconify icon={"svg-spinners:12-dots-scale-rotate" as any} width={40} sx={{ color: 'primary.main' }} />
                    </Box>
                ) : employee ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {/* Header Info - Persistent */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, px: 2 }}>
                            <Box
                                sx={{
                                    width: 100,
                                    height: 100,
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    overflow: 'hidden',
                                    border: (theme) => `3px solid ${theme.palette.background.paper}`,
                                    boxShadow: (theme) => `0 8px 24px ${theme.palette.mode === 'light' ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.4)'}`,
                                    flexShrink: 0,
                                    position: 'relative',
                                    bgcolor: (theme) => {
                                        if (employee.profile_picture) return 'transparent';
                                        // Generate pastel color based on name
                                        const colors = ['#E2F0CB', '#B5EAD7', '#C7CEEA', '#FFDAC1', '#FFB7B2', '#FF9AA2'];
                                        let hash = 0;
                                        const name = employee.employee_name || '';
                                        for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash * 31) - hash);
                                        return colors[Math.abs(hash) % colors.length];

                                    }
                                }}
                            >
                                {employee.profile_picture ? (
                                    <Box component="img" src={employee.profile_picture} sx={{ width: 1, height: 1, objectFit: 'cover' }} />
                                ) : (
                                    <Typography variant="h3" sx={{
                                        fontWeight: 800,
                                        fontFamily: 'inherit',
                                        color: (theme) => {
                                            // Darker version of pastel for text
                                            const name = employee.employee_name || '';
                                            let hash = 0;
                                            for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash * 31) - hash);
                                            const textColors = ['#4F7942', '#2D5A27', '#3F51B5', '#BF360C', '#C62828', '#AD1457'];
                                            return textColors[Math.abs(hash) % textColors.length];

                                        }
                                    }}>
                                        {(employee.employee_name || '?').charAt(0).toUpperCase()}
                                    </Typography>
                                )}
                            </Box>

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
                                            employee.skill.toLowerCase().includes('highly') ? 'success' :
                                                employee.skill.toLowerCase().includes('skilled') && !employee.skill.toLowerCase().includes('semi') && !employee.skill.toLowerCase().includes('un') ? 'info' :
                                                    employee.skill.toLowerCase().includes('semi') ? 'warning' : 'default'
                                        }
                                    >
                                        {employee.skill}{employee.skill_level ? ` (${employee.skill_level})` : ''}
                                    </Label>
                                )}
                                {renderStatus(employee.status)}
                            </Box>
                        </Box>

                        <Tabs
                            value={currentTab}
                            onChange={(e, newValue) => setCurrentTab(newValue)}
                            sx={{
                                px: 2,
                                borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
                                '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
                                '& .MuiTab-root': {
                                    py: 2,
                                    minHeight: 48,
                                    fontWeight: 700,
                                    fontSize: '0.875rem',
                                    color: 'text.secondary',
                                    '&.Mui-selected': { color: 'primary.main' },
                                    '& .MuiTab-iconWrapper': { mr: '10px !important' }
                                }
                            }}
                        >
                            <Tab label="Employee Info" icon={<LuUserCheck size={20} />} iconPosition="start" />
                            {/* <Tab label="Performance" icon={<Iconify icon={"solar:chart-bold" as any} width={20} />} iconPosition="start" /> */}
                            <Tab label="Salary Info" icon={<TbMoneybagPlus size={20} />} iconPosition="start" />
                            <Tab label="Documents" icon={<GrDocumentLocked size={20} />} iconPosition="start" />
                            <Tab label="History & Logs" icon={<Iconify icon="solar:history-bold" width={20} />} iconPosition="start" />
                            <Tab label="Face Biometrics" icon={<Iconify icon={"solar:face-scan-circle-bold" as any} width={20} />} iconPosition="start" />
                        </Tabs>

                        <Box sx={{ px: { xs: 2, md: 3 }, pb: 3, pt: 1 }}>
                            {currentTab === 0 && (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    {/* Contact Information */}
                                    <Box>
                                        <SectionHeader title="Contact Information" icon="solar:phone-calling-bold" />
                                        <Box sx={{ display: 'grid', columnGap: 4, rowGap: 3.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' } }}>
                                            <DetailItem label="Official Email" value={employee.email} icon="solar:letter-bold" />
                                            <DetailItem label="Personal Email" value={employee.personal_email} icon="solar:letter-bold" />
                                            <DetailItem label="Personal Phone" value={employee.phone} icon="solar:phone-bold" />
                                            <DetailItem label="Office Phone" value={employee.office_phone_number} icon="solar:phone-bold" />
                                            <DetailItem label="User Login" value={employee.user} icon="solar:user-bold" />
                                        </Box>
                                    </Box>

                                    <Divider sx={{ borderStyle: 'dashed' }} />

                                    {/* Employment Details */}
                                    <Box>
                                        <SectionHeader title="Employment Details" icon="solar:case-bold" />
                                        <Box sx={{ display: 'grid', columnGap: 4, rowGap: 3.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' } }}>
                                            <DetailItem label="Department" value={employee.department} icon="solar:buildings-bold" />
                                            <DetailItem label="Designation" value={employee.designation} icon="solar:medal-star-bold" />
                                            <DetailItem label="Employee Type" value={employee.employee_type} icon="solar:user-id-bold" />
                                            <DetailItem label="Skill" value={employee.skill} icon="solar:star-fall-bold" />
                                            <DetailItem label="Skill Level" value={employee.skill_level} icon="solar:star-fall-bold" />
                                            <DetailItem label="Production Type" value={employee.production_type} icon="solar:box-bold" />
                                            <DetailItem label="Joining Date" value={employee.date_of_joining ? fDate(employee.date_of_joining, 'DD-MM-YYYY') : '-'} icon="solar:calendar-bold" />
                                            {(employee.status === 'Inactive' || employee.status === 'Left' || employee.date_of_leaving) && (
                                                <DetailItem label="Date of Leaving (DOL)" value={employee.date_of_leaving ? fDate(employee.date_of_leaving, 'DD-MM-YYYY') : '-'} icon="solar:calendar-bold" />
                                            )}
                                            <DetailItem label="Line" value={employee.line_order} icon="solar:settings-minimalistic-bold" />
                                            {employee.line_status && (
                                                <DetailItem label="Line Status" value={employee.line_status} icon="solar:tag-bold" />
                                            )}
                                            <DetailItem label="Shift" value={employee.shift} icon="solar:clock-circle-bold" />
                                            {(String(employee.employee_type || '').toLowerCase().includes('security') ||
                                              String(employee.designation || '').toLowerCase().includes('security') ||
                                              String(employee.department || '').toLowerCase().includes('security')) && (
                                                <DetailItem label="Weekly Off" value={employee.weekly_off || 'Sunday'} icon="solar:calendar-bold" />
                                            )}
                                            {(String(employee.employee_type || '').toLowerCase().includes('security') ||
                                              String(employee.designation || '').toLowerCase().includes('security') ||
                                              String(employee.department || '').toLowerCase().includes('security')) && (
                                                <DetailItem label="Weekly Off" value={employee.weekly_off || 'Sunday'} icon="solar:calendar-bold" />
                                            )}
                                            <DetailItem label="Bus - Travel Route" value={employee.bus_travel_route} icon="solar:bus-bold" />
                                            {employee.bus_route_point && (
                                                <DetailItem label="Bus Route Point" value={employee.bus_route_point} icon="solar:map-point-bold" />
                                            )}
                                        </Box>
                                    </Box>

                                    <Divider sx={{ borderStyle: 'dashed' }} />

                                    {/* Personal Details */}
                                    <Box>
                                        <SectionHeader title="Personal Details" icon="solar:user-id-bold" />
                                        <Box sx={{ display: 'grid', columnGap: 4, rowGap: 3.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' } }}>
                                            <DetailItem label="Date of Birth" value={employee.dob ? fDate(employee.dob, 'DD-MM-YYYY') : '-'} icon="solar:calendar-bold" />
                                            <DetailItem label="Gender" value={employee.sex} icon="solar:user-bold" />
                                            <DetailItem label="Blood Group" value={employee.blood_group} icon="solar:drop-bold" />
                                            <DetailItem label="Marital Status" value={employee.marital_status} icon="solar:heart-bold" />
                                            <DetailItem label="Father/Husband Name" value={employee.father_husband_name} icon="solar:user-bold" />
                                            <DetailItem label="Qualification" value={employee.qualification} icon="solar:diploma-bold" />
                                            <DetailItem label="Aadhar Number" value={employee.aadhar_number} icon="solar:card-bold" />
                                        </Box>
                                    </Box>

                                    <Divider sx={{ borderStyle: 'dashed' }} />

                                    {/* Location Details */}
                                    <Box>
                                        <SectionHeader title="Location Details" icon="solar:earth-bold" />
                                        <Box sx={{ display: 'grid', columnGap: 4, rowGap: 3.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' } }}>
                                            <DetailItem label="Country" value={employee.country} icon="solar:earth-bold" />
                                            <DetailItem label="State" value={employee.state} icon="solar:map-point-bold" />
                                            <DetailItem label="City" value={employee.city} icon="solar:map-point-bold" />
                                            {employee.full_address && (
                                                <Box sx={{ gridColumn: { xs: 'span 1', sm: 'span 2', md: 'span 3' } }}>
                                                    <DetailItem label="Full Address" value={employee.full_address} icon="solar:map-point-wave-bold" />
                                                </Box>
                                            )}
                                        </Box>
                                    </Box>
                                </Box>
                            )}

                            {currentTab === 1 && (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    {/* Bank & Identification */}
                                    <Box>
                                        <SectionHeader title="Bank & Identification" icon="solar:card-bold" />
                                        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' } }}>
                                            <DetailItem
                                                label="Bank Account"
                                                value={bankDetails ? `A/C Number: ${bankDetails.account_number}\nBank: ${bankDetails.bank_name}` : employee.bank_account}
                                                icon="solar:card-bold"
                                            />


                                            <DetailItem label="PF Number" value={employee.pf_number} icon="solar:document-bold" />
                                            <DetailItem label="UAN Number" value={employee.uan_number} icon="solar:card-2-bold" />
                                            <DetailItem label="ESI No" value={employee.esi_no} icon="solar:health-bold" />
                                            <DetailItem label="PAN Number" value={employee.pan_number} icon="solar:card-outline" />
                                        </Box>
                                    </Box>


                                    <Divider sx={{ borderStyle: 'dashed' }} />

                                    {/* Financial Summary */}
                                    <Box>
                                        <SectionHeader title="Financial Summary" icon="solar:wallet-money-bold" />
                                        {/* CTC Card */}
                                        <Box sx={{
                                            mb: 3, p: 3, borderRadius: 2,
                                            bgcolor: (theme) => theme.palette.mode === 'light' ? 'grey.50' : 'grey.900',
                                            border: (theme) => `1px solid ${theme.palette.divider}`,
                                            boxShadow: (theme) => theme.customShadows?.z4
                                        }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                                <Iconify icon="solar:dollar-minimalistic-bold" width={20} sx={{ color: 'primary.main' }} />
                                                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase' }}>
                                                    Cost to Company (Monthly)
                                                </Typography>
                                            </Box>
                                            <Typography variant="h4" sx={{ fontWeight: 800, color: 'primary.main', display: 'flex', alignItems: 'center' }}>
                                                <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mr: 1, fontSize: '0.8em', color: 'primary.main' }}>{hrSettings.currency_symbol}</Box>
                                                {employee.ctc ? fNumber(parseFloat(employee.ctc), { locale: hrSettings.default_locale }) : '-'}
                                            </Typography>
                                        </Box>

                                        {/* Earnings & Deductions Grid */}
                                        <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: '1fr 1fr' }} gap={3} sx={{ mb: 3 }}>
                                            {/* Earnings Card */}
                                            <Box sx={{
                                                p: 3, borderRadius: 2,
                                                bgcolor: (theme) => theme.palette.mode === 'light' ? 'success.lighter' : 'grey.900',
                                                border: (theme) => `1px solid ${theme.palette.success.light}`,
                                            }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
                                                    <Box sx={{
                                                        width: 32,
                                                        height: 32,
                                                        borderRadius: 1.5,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        bgcolor: 'success.main',
                                                        color: 'white'
                                                    }}>
                                                        <Iconify icon="solar:chart-2-bold" width={18} />
                                                    </Box>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'success.darker' }}>Earnings</Typography>
                                                </Box>
                                                <Box display="flex" flexDirection="column" gap={1.5}>
                                                    {(employee.earnings || []).map((item: any, idx: number) => (
                                                        <SalaryItem key={idx} label={item.component_name} value={item.amount} hrSettings={hrSettings} />
                                                    ))}
                                                    {(!employee.earnings || employee.earnings.length === 0) && (
                                                        <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No earnings defined</Typography>
                                                    )}
                                                </Box>
                                            </Box>

                                            {/* Deductions Card */}
                                            <Box sx={{
                                                p: 3, borderRadius: 2,
                                                bgcolor: (theme) => theme.palette.mode === 'light' ? 'warning.lighter' : 'grey.900',
                                                border: (theme) => `1px solid ${theme.palette.warning.light}`,
                                            }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
                                                    <Box sx={{
                                                        width: 32,
                                                        height: 32,
                                                        borderRadius: 1.5,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        bgcolor: 'warning.main',
                                                        color: 'white'
                                                    }}>
                                                        <Iconify icon="solar:chart-square-bold" width={18} />
                                                    </Box>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'warning.darker' }}>Deductions</Typography>
                                                </Box>
                                                <Box display="flex" flexDirection="column" gap={1.5}>
                                                    {(employee.deductions || []).map((item: any, idx: number) => (
                                                        <SalaryItem key={idx} label={item.component_name} value={item.amount} hrSettings={hrSettings} />
                                                    ))}
                                                    {(!employee.deductions || employee.deductions.length === 0) && (
                                                        <Typography variant="body2" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>No deductions defined</Typography>
                                                    )}
                                                </Box>
                                            </Box>
                                        </Box>

                                        {/* Net Salary Summary */}
                                        <Box sx={{
                                            p: 3, borderRadius: 2,
                                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.05),
                                            border: (theme) => `1px dashed ${alpha(theme.palette.primary.main, 0.3)}`
                                        }}>
                                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                                                <Box>
                                                    <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>Net Salary (Monthly)</Typography>
                                                    <Typography variant="h4" sx={{ color: 'primary.main', fontWeight: 800, display: 'flex', alignItems: 'center' }}>
                                                        <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mr: 1, fontSize: '0.8em', color: 'primary.main' }}>{hrSettings.currency_symbol}</Box>
                                                        {fNumber(employee.net_salary || 0, { locale: hrSettings.default_locale })}
                                                    </Typography>
                                                </Box>
                                                <Stack direction="row" spacing={4}>
                                                    <Box sx={{ textAlign: 'right' }}>
                                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Earnings</Typography>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'success.main', display: 'flex', alignItems: 'center' }}>
                                                            + <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mx: 0.5, color: 'success.main' }}>{hrSettings.currency_symbol}</Box>
                                                            {fNumber(employee.total_earnings || 0, { locale: hrSettings.default_locale })}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ textAlign: 'right' }}>
                                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Deductions</Typography>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'error.main', display: 'flex', alignItems: 'center' }}>
                                                            - <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mx: 0.5, color: 'error.main' }}>{hrSettings.currency_symbol}</Box>
                                                            {fNumber(employee.total_deductions || 0, { locale: hrSettings.default_locale })}
                                                        </Typography>
                                                    </Box>
                                                </Stack>
                                            </Stack>
                                        </Box>
                                    </Box>
                                </Box>
                            )}

                            {currentTab === 2 && (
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
                                                        border: (theme) => `1px solid ${theme.palette.divider}`,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        '&:hover': { bgcolor: 'background.neutral' }
                                                    }}
                                                >
                                                    <Stack direction="row" spacing={2} alignItems="center">
                                                        <Iconify icon="solar:file-text-bold" width={24} sx={{ color: 'primary.main' }} />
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
                                                        <Iconify icon="solar:download-bold" />
                                                    </IconButton>
                                                </Box>
                                            ))
                                        ) : (
                                            <Box sx={{ py: 5, textAlign: 'center', color: 'text.disabled' }}>
                                                <Iconify icon="solar:document-bold" width={48} sx={{ mb: 1, opacity: 0.5 }} />
                                                <Typography variant="body2">No documents available</Typography>
                                            </Box>
                                        )}
                                    </Box>
                                </Box>
                            )}

                            {currentTab === 3 && (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    {/* Skill Progression History */}
                                    <Box>
                                        <SectionHeader title="Skill Progression History" icon="solar:star-fall-bold" />
                                        {skillHistory.length > 0 ? (
                                            <TableContainer sx={{ borderRadius: 2, border: (theme) => `1px solid ${theme.palette.divider}`, overflow: 'hidden', boxShadow: (theme) => `0 1px 3px ${alpha(theme.palette.common.black, 0.04)}` }}>
                                                <Table size="small">
                                                    <TableHead sx={{ bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04) }}>
                                                        <TableRow>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Date & Time</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Skill Transition</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Changed By</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Reason / Remarks</TableCell>
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {skillHistory.slice(skillPage * skillRowsPerPage, skillPage * skillRowsPerPage + skillRowsPerPage).map((h: any) => (
                                                            <TableRow key={h.name} hover sx={{ '& td': { py: 1.5 } }}>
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
                                                                        <Label variant="soft" color={
                                                                            (h.to_skill || '').toLowerCase().includes('highly') ? 'success' :
                                                                                (h.to_skill || '').toLowerCase().includes('skilled') && !(h.to_skill || '').toLowerCase().includes('semi') && !(h.to_skill || '').toLowerCase().includes('un') ? 'info' :
                                                                                    (h.to_skill || '').toLowerCase().includes('semi') ? 'warning' : 'default'
                                                                        } sx={{ fontWeight: 700 }}>
                                                                            {h.to_skill
                                                                                ? `${h.to_skill}${h.to_skill_level ? ` (${h.to_skill_level})` : ''}`
                                                                                : (h.to_skill_level || 'Cleared')}
                                                                        </Label>
                                                                    </Box>
                                                                </TableCell>
                                                                <TableCell sx={{ color: 'text.primary', fontWeight: 600, fontSize: '0.875rem' }}>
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
                                                    onRowsPerPageChange={(e) => {
                                                        setSkillRowsPerPage(parseInt(e.target.value, 10));
                                                        setSkillPage(0);
                                                    }}
                                                    rowsPerPageOptions={[5, 10, 25]}
                                                    sx={{ borderTop: (theme) => `1px solid ${theme.palette.divider}` }}
                                                />
                                            </TableContainer>
                                        ) : (
                                            <Box sx={{ py: 4, textAlign: 'center', bgcolor: 'action.hover', borderRadius: 1.5, border: (theme) => `1px dashed ${theme.palette.divider}` }}>
                                                <Iconify icon={"solar:star-fall-bold" as any} width={36} sx={{ color: 'text.disabled', mb: 1, opacity: 0.6 }} />
                                                <Typography variant="body2" sx={{ color: 'text.secondary' }}>No skill change history recorded yet</Typography>
                                            </Box>
                                        )}
                                    </Box>

                                    <Divider sx={{ borderStyle: 'dashed' }} />

                                    {/* Salary Revision History */}
                                    <Box>
                                        <SectionHeader title="Salary Revision History" icon="solar:wallet-money-bold" />
                                        {salaryHistory.length > 0 ? (
                                            <TableContainer sx={{ borderRadius: 2, border: (theme) => `1px solid ${theme.palette.divider}`, overflow: 'hidden', boxShadow: (theme) => `0 1px 3px ${alpha(theme.palette.common.black, 0.04)}` }}>
                                                <Table size="small">
                                                    <TableHead sx={{ bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04) }}>
                                                        <TableRow>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Effective Date</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>CTC Revision</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Net Salary Revision</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Changed By</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: 0.3, textTransform: 'uppercase', color: 'text.secondary', py: 1.5 }}>Reason / Remarks</TableCell>
                                                            <TableCell align="right" sx={{ py: 1.5 }} />
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {salaryHistory.slice(salaryPage * salaryRowsPerPage, salaryPage * salaryRowsPerPage + salaryRowsPerPage).map((s: any) => {
                                                            const ctcDiff = (s.new_ctc || 0) - (s.previous_ctc || 0);
                                                            const netDiff = (s.new_net_salary || 0) - (s.previous_net_salary || 0);
                                                            const isCtcChanged = ctcDiff !== 0;
                                                            const isNetChanged = netDiff !== 0;

                                                            return (
                                                                <TableRow key={s.name} hover sx={{ '& td': { py: 1.5, borderBottom: (theme) => `1px solid ${theme.palette.divider}` } }}>
                                                                    <TableCell sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                                                        {s.changed_at ? fDate(s.changed_at, 'DD-MM-YYYY hh:mm A') : '-'}
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        {!isCtcChanged ? (
                                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                                <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                                                                                    {hrSettings.currency_symbol}{fNumber(s.new_ctc || 0, { locale: hrSettings.default_locale })}
                                                                                </Typography>
                                                                                <Label variant="soft" color="default" sx={{ height: 20, fontSize: '0.7rem' }}>
                                                                                    Unchanged
                                                                                </Label>
                                                                            </Box>
                                                                        ) : (
                                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'nowrap' }}>
                                                                                <Typography variant="body2" sx={{ color: 'text.disabled', textDecoration: 'line-through' }}>
                                                                                    {hrSettings.currency_symbol}{fNumber(s.previous_ctc || 0, { locale: hrSettings.default_locale })}
                                                                                </Typography>
                                                                                <Iconify icon={"solar:arrow-right-outline" as any} width={14} sx={{ color: 'text.disabled' }} />
                                                                                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: ctcDiff > 0 ? 'success.main' : 'error.main' }}>
                                                                                    {hrSettings.currency_symbol}{fNumber(s.new_ctc || 0, { locale: hrSettings.default_locale })}
                                                                                </Typography>
                                                                                <Label variant="soft" color={ctcDiff > 0 ? 'success' : 'error'} sx={{ height: 20, fontSize: '0.7rem' }}>
                                                                                    {ctcDiff > 0 ? `+${hrSettings.currency_symbol}${fNumber(ctcDiff)}` : `-${hrSettings.currency_symbol}${fNumber(Math.abs(ctcDiff))}`}
                                                                                </Label>
                                                                            </Box>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        {!isNetChanged ? (
                                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                                <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                                                                                    {hrSettings.currency_symbol}{fNumber(s.new_net_salary || 0, { locale: hrSettings.default_locale })}
                                                                                </Typography>
                                                                                <Label variant="soft" color="default" sx={{ height: 20, fontSize: '0.7rem' }}>
                                                                                    Unchanged
                                                                                </Label>
                                                                            </Box>
                                                                        ) : (
                                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'nowrap' }}>
                                                                                <Typography variant="body2" sx={{ color: 'text.disabled', textDecoration: 'line-through' }}>
                                                                                    {hrSettings.currency_symbol}{fNumber(s.previous_net_salary || 0, { locale: hrSettings.default_locale })}
                                                                                </Typography>
                                                                                <Iconify icon={"solar:arrow-right-outline" as any} width={14} sx={{ color: 'text.disabled' }} />
                                                                                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: netDiff > 0 ? 'success.main' : 'error.main' }}>
                                                                                    {hrSettings.currency_symbol}{fNumber(s.new_net_salary || 0, { locale: hrSettings.default_locale })}
                                                                                </Typography>
                                                                                <Label variant="soft" color={netDiff > 0 ? 'success' : 'error'} sx={{ height: 20, fontSize: '0.7rem' }}>
                                                                                    {netDiff > 0 ? `+${hrSettings.currency_symbol}${fNumber(netDiff)}` : `-${hrSettings.currency_symbol}${fNumber(Math.abs(netDiff))}`}
                                                                                </Label>
                                                                            </Box>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell sx={{ color: 'text.primary', fontWeight: 600, fontSize: '0.875rem' }}>
                                                                        {s.changed_by_name || s.changed_by || '-'}
                                                                    </TableCell>
                                                                    <TableCell sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                                                                        {s.reason || '-'}
                                                                    </TableCell>
                                                                    <TableCell align="right">
                                                                        <IconButton size="small" onClick={() => setSelectedSalaryHistory(s)} sx={{ color: 'info.main' }}>
                                                                            <Iconify icon="solar:eye-bold" />
                                                                        </IconButton>
                                                                    </TableCell>
                                                                </TableRow>
                                                            );
                                                        })}
                                                    </TableBody>
                                                </Table>
                                                <TablePagination
                                                    component="div"
                                                    count={salaryHistory.length}
                                                    page={salaryPage}
                                                    onPageChange={(_, newPage) => setSalaryPage(newPage)}
                                                    rowsPerPage={salaryRowsPerPage}
                                                    onRowsPerPageChange={(e) => {
                                                        setSalaryRowsPerPage(parseInt(e.target.value, 10));
                                                        setSalaryPage(0);
                                                    }}
                                                    rowsPerPageOptions={[5, 10, 25]}
                                                    sx={{ borderTop: (theme) => `1px solid ${theme.palette.divider}` }}
                                                />
                                            </TableContainer>
                                        ) : (
                                            <Box sx={{ py: 4, textAlign: 'center', bgcolor: 'action.hover', borderRadius: 1.5, border: (theme) => `1px dashed ${theme.palette.divider}` }}>
                                                <Iconify icon={"solar:wallet-money-bold" as any} width={36} sx={{ color: 'text.disabled', mb: 1, opacity: 0.6 }} />
                                                <Typography variant="body2" sx={{ color: 'text.secondary' }}>No salary revision history recorded yet</Typography>
                                            </Box>
                                        )}
                                    </Box>
                                </Box>
                            )}

                            {currentTab === 4 && (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    {Number(employee.face_enrolled) === 1 ? (
                                        <Card
                                            sx={{
                                                p: 3,
                                                borderRadius: 2,
                                                bgcolor: (theme) => alpha(theme.palette.grey[500], 0.04),
                                                border: (theme) => `1px solid ${alpha(theme.palette.grey[500], 0.16)}`,
                                            }}
                                        >
                                            <Stack spacing={2.5}>
                                                <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
                                                    <Stack direction="row" alignItems="center" spacing={1.5}>
                                                        <Box
                                                            sx={{
                                                                width: 40,
                                                                height: 40,
                                                                borderRadius: '10px',
                                                                bgcolor: alpha(COMMON_COLORS.emerald.main, 0.15),
                                                                color: COMMON_COLORS.emerald.main,
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                            }}
                                                        >
                                                            <Iconify icon={"solar:shield-check-bold" as any} width={24} />
                                                        </Box>
                                                        <Box>
                                                            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                                                Face Biometrics Enrolled & Verified
                                                            </Typography>
                                                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                                                Enrolled on:{' '}
                                                                {employee.face_enrolled_at
                                                                    ? dayjs(employee.face_enrolled_at).format('DD MMM YYYY, hh:mm A')
                                                                    : 'Recorded in database'}
                                                            </Typography>
                                                        </Box>
                                                    </Stack>

                                                    <Label
                                                        color="success"
                                                        variant="filled"
                                                        startIcon={<Iconify icon={"solar:check-circle-bold" as any} width={14} />}
                                                    >
                                                        Kiosk Ready
                                                    </Label>
                                                </Stack>

                                                <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '200px 1fr' }} gap={3} alignItems="center">
                                                    <Box
                                                        sx={{
                                                            position: 'relative',
                                                            width: { xs: 180, sm: 200 },
                                                            height: 220,
                                                            mx: { xs: 'auto', sm: 0 },
                                                            borderRadius: 2,
                                                            overflow: 'hidden',
                                                            border: `2px solid ${COMMON_COLORS.emerald.main}`,
                                                            boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                                                        }}
                                                    >
                                                        <Box
                                                            component="img"
                                                            src={employee.face_enrolled_image || employee.profile_picture || '/assets/placeholder.svg'}
                                                            alt={employee.employee_name}
                                                            sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                        />
                                                        <Box
                                                            sx={{
                                                                position: 'absolute',
                                                                bottom: 0,
                                                                left: 0,
                                                                right: 0,
                                                                py: 0.5,
                                                                textAlign: 'center',
                                                                bgcolor: 'rgba(0,0,0,0.65)',
                                                                color: '#ffffff',
                                                                fontSize: 10,
                                                                fontWeight: 700,
                                                                backdropFilter: 'blur(4px)',
                                                            }}
                                                        >
                                                            Enrolled Reference Photo
                                                        </Box>
                                                    </Box>

                                                    <Stack spacing={1.5}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                                            Biometric Verification Status
                                                        </Typography>

                                                        <Stack spacing={1}>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body2', color: 'text.secondary' }}>
                                                                <Iconify icon={"solar:check-circle-bold" as any} width={16} sx={{ color: COMMON_COLORS.emerald.main }} />
                                                                128-D facial vector embedding generated and stored
                                                            </Box>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body2', color: 'text.secondary' }}>
                                                                <Iconify icon={"solar:check-circle-bold" as any} width={16} sx={{ color: COMMON_COLORS.emerald.main }} />
                                                                Live kiosk matching enabled for line changes & attendance
                                                            </Box>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body2', color: 'text.secondary' }}>
                                                                <Iconify icon={"solar:check-circle-bold" as any} width={16} sx={{ color: COMMON_COLORS.emerald.main }} />
                                                                Biometric identifier: {employee.name || employee.employee_id}
                                                            </Box>
                                                        </Stack>
                                                    </Stack>
                                                </Box>
                                            </Stack>
                                        </Card>
                                    ) : (
                                        <Card
                                            sx={{
                                                p: 4,
                                                textAlign: 'center',
                                                borderRadius: 2,
                                                bgcolor: (theme) => alpha(theme.palette.grey[500], 0.04),
                                                border: (theme) => `1px solid ${alpha(theme.palette.grey[500], 0.16)}`,
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    width: 64,
                                                    height: 64,
                                                    borderRadius: '50%',
                                                    bgcolor: alpha(COMMON_COLORS.emerald.main, 0.12),
                                                    color: COMMON_COLORS.emerald.main,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    mx: 'auto',
                                                    mb: 2,
                                                }}
                                            >
                                                <Iconify icon={"solar:face-scan-circle-bold" as any} width={34} />
                                            </Box>
                                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                                                Biometrics Not Enrolled
                                            </Typography>
                                            <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 480, mx: 'auto', mb: 3 }}>
                                                This employee does not have facial recognition biometrics on file yet. Enrolling their face allows automated hands-free worker line reassignments at the Face Line Change Kiosk.
                                            </Typography>
                                            <Button
                                                variant="contained"
                                                startIcon={<Iconify icon={"solar:face-scan-circle-bold" as any} />}
                                                onClick={() => setEnrollModalOpen(true)}
                                                sx={{
                                                    bgcolor: COMMON_COLORS.emerald.main,
                                                    color: '#ffffff',
                                                    fontWeight: 700,
                                                    px: 3,
                                                    py: 1,
                                                    borderRadius: 2,
                                                    boxShadow: (theme) => `0 4px 14px ${alpha(COMMON_COLORS.emerald.main, 0.35)}`,
                                                    '&:hover': { bgcolor: COMMON_COLORS.emerald.dark },
                                                }}
                                            >
                                                Enroll Face Biometrics Now
                                            </Button>
                                        </Card>
                                    )}
                                </Box>
                            )}
                        </Box>
                    </Box>

                ) : (
                    <Box sx={{ py: 10, textAlign: 'center' }}>
                        <Iconify icon={"solar:ghost-bold" as any} width={64} sx={{ color: 'text.disabled', mb: 2 }} />
                        <Typography variant="h6" sx={{ color: 'text.secondary' }}>No Profile Found</Typography>
                    </Box>
                )}
            </Card>

            <SalaryHistoryDetailsDialog
                open={Boolean(selectedSalaryHistory)}
                onClose={() => setSelectedSalaryHistory(null)}
                historyItem={selectedSalaryHistory}
                currencySymbol={hrSettings.currency_symbol}
                locale={hrSettings.default_locale}
            />

            {enrollModalOpen && (
                <EmployeeFaceEnrollmentDialog
                    open={enrollModalOpen}
                    onClose={() => setEnrollModalOpen(false)}
                    employeeId={employee?.name || employeeId || ''}
                    employeeName={employee?.employee_name || ''}
                    department={employee?.department}
                    designation={employee?.designation}
                    currentPhoto={employee?.face_enrolled_image || employee?.profile_picture}
                    saveImmediately
                    onSuccess={(res) => {
                        setEmployee((prev: any) => ({
                            ...prev,
                            face_enrolled: 1,
                            face_enrolled_image: res.face_enrolled_image || prev?.face_enrolled_image,
                            face_enrolled_at: res.face_enrolled_at || dayjs().format('YYYY-MM-DD HH:mm:ss'),
                        }));
                        if (employeeId) {
                            getHRDoc('Employee', employeeId).then(setEmployee).catch(console.error);
                        }
                        enqueueSnackbar('Face biometrics enrolled successfully!', { variant: 'success' });
                    }}
                />
            )}

            <ConfirmDialog
                open={confirmRemoveOpen}
                onClose={() => { if (!removingBiometrics) setConfirmRemoveOpen(false); }}
                isLoading={removingBiometrics}
                title="Remove Face Biometrics"
                content={`Are you sure you want to remove enrolled facial biometrics for ${employee?.employee_name}? They will not be able to use the automated face line change kiosk until re-enrolled.`}
                action={
                    <LoadingButton
                        variant="contained"
                        color="error"
                        loading={removingBiometrics}
                        onClick={handleConfirmRemoveBiometrics}
                    >
                        Confirm Remove
                    </LoadingButton>
                }
            />
        </DashboardContent>
    );
}

function SectionHeader({ title, icon, noMargin = false }: { title: string; icon: string, noMargin?: boolean }) {
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, mb: noMargin ? 0 : 3 }}>
            <Iconify icon={icon as any} width={22} sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 800, textTransform: 'uppercase', fontSize: '15.5px', letterSpacing: 0.5 }}>
                {title}
            </Typography>
        </Box>
    );
}

function DetailItem({ label, value, icon, color = 'text.primary', labelColor = 'text.secondary' }: { label: string; value?: string | null; icon: string; color?: string; labelColor?: string }) {
    return (
        <Box sx={{ py: 0.5 }}>
            <Typography variant="caption" sx={{ color: labelColor, fontWeight: 700, textTransform: 'uppercase', fontSize: '0.8rem', letterSpacing: 0.4, mb: 0.75, display: 'block' }}>
                {label}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                <Iconify icon={icon as any} width={20} sx={{ color: 'text.secondary', flexShrink: 0 }} />
                <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '0.975rem', color, whiteSpace: 'pre-line' }}>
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

