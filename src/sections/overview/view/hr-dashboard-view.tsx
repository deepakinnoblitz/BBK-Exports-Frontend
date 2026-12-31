import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { useState, useEffect, useCallback } from 'react';
import {
    FaUsers,
    FaUserCheck,
    FaUserXmark,
    FaUserClock,
    FaFingerprint,
    FaTriangleExclamation,
} from "react-icons/fa6";

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import { DashboardContent } from 'src/layouts/dashboard';
import {
    fetchMonthHolidays,
    fetchAttendanceStats,
    fetchHRDashboardData,
    fetchUpcomingRenewals,
    fetchWorkforceAnalytics,
    fetchFactoryManpowerDetails,
    fetchWeeklyPresentChartData,
    type WorkforceAnalyticsData,
    fetchMissingAttendanceChartData,
    fetchWeeklyPresentAbsentChartData
} from 'src/api/dashboard';

import { Loader } from 'src/components/loader';

import { useAuth } from 'src/auth/auth-context';

import { HRCalendar } from '../hr-calendar';
import { LineWiseChart } from '../line-wise-chart';
import { ShiftWiseChart } from '../shift-wise-chart';
import { HRAnnouncements } from '../hr-announcements';
import { HRSummaryWidget } from '../hr-summary-widget';
import { HRDashboardTable } from '../hr-dashboard-table';
import { FactoryManpowerCard } from '../factory-manpower-card';
import { DepartmentWiseChart } from '../department-wise-chart';
import { DateRangeFilterButton } from '../date-range-filter-button';
import { WorkersSkillMatrixChart } from '../workers-skill-matrix-chart';
// import { DashboardEomCard } from '../dashboard-eom-card';
import { WeeklyPresentAbsentChart } from '../weekly-present-absent-chart';

// ----------------------------------------------------------------------

export function HRDashboardView() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [chartLoading, setChartLoading] = useState(false);
    const [workforceData, setWorkforceData] = useState<WorkforceAnalyticsData | null>(null);
    const [selectedStartDate, setSelectedStartDate] = useState<Dayjs>(dayjs());
    const [selectedEndDate, setSelectedEndDate] = useState<Dayjs>(dayjs());
    const [data, setData] = useState<any>({
        announcements: [],
        total_employees: 0,
        pending_leaves: 0,
        pending_request: 0,
        present_today: 0,
        missing_attendance: 0,
        todays_leaves: [],
        todays_birthdays: [],
        holidays: [],
        pending_leaves_list: [],
        pending_requests_list: [],
        consecutive_absent_count: 0,
        consecutive_absent_list: [],
        missing_attendance_chart: [],
        weekly_present_chart: [],
        weekly_present_absent: []
    });

    const [attendanceFilter, setAttendanceFilter] = useState('Last 7 Days');
    const [attendanceStartDate, setAttendanceStartDate] = useState<Dayjs>(dayjs().subtract(6, 'day'));
    const [attendanceEndDate, setAttendanceEndDate] = useState<Dayjs>(dayjs());
    const [attendancePreset, setAttendancePreset] = useState<string>('Last 7 Days');
    const [attendanceLoading, setAttendanceLoading] = useState(false);
    const [, setAttendanceDates] = useState<{ from: string; to: string }>({
        from: '',
        to: ''
    });

    const [lineWiseStartDate, setLineWiseStartDate] = useState<Dayjs>(dayjs());
    const [lineWiseEndDate, setLineWiseEndDate] = useState<Dayjs>(dayjs());
    const [lineWiseLoading, setLineWiseLoading] = useState(false);

    const [manpowerStartDate, setManpowerStartDate] = useState<Dayjs>(dayjs());
    const [manpowerEndDate, setManpowerEndDate] = useState<Dayjs>(dayjs());
    const [manpowerLines, setManpowerLines] = useState<string[]>([]);
    const [manpowerSkills, setManpowerSkills] = useState<string[]>([]);
    const [manpowerEmployeeTypes, setManpowerEmployeeTypes] = useState<string[]>([]);
    const [manpowerLoading, setManpowerLoading] = useState(false);

    const reloadFactoryManpower = async (
        start: Dayjs,
        end: Dayjs,
        lines: string[],
        skills: string[],
        employeeTypes: string[]
    ) => {
        setManpowerLoading(true);
        try {
            const result = await fetchFactoryManpowerDetails({
                start_date: start.format('YYYY-MM-DD'),
                end_date: end.format('YYYY-MM-DD'),
                line: lines,
                skill: skills,
                employee_type: employeeTypes,
            });
            setData((prev: any) => ({ ...prev, factory_manpower: result }));
        } catch (error) {
            console.error('Failed to update factory manpower details:', error);
        } finally {
            setManpowerLoading(false);
        }
    };

    const handleManpowerDateChange = (start: Dayjs, end: Dayjs) => {
        setManpowerStartDate(start);
        setManpowerEndDate(end);
        reloadFactoryManpower(start, end, manpowerLines, manpowerSkills, manpowerEmployeeTypes);
    };

    const handleManpowerResetDate = () => {
        const today = dayjs();
        setManpowerStartDate(today);
        setManpowerEndDate(today);
        setManpowerLines([]);
        setManpowerSkills([]);
        setManpowerEmployeeTypes([]);
        reloadFactoryManpower(today, today, [], [], []);
    };

    const handleManpowerLineChange = (lines: string[]) => {
        setManpowerLines(lines);
        reloadFactoryManpower(manpowerStartDate, manpowerEndDate, lines, manpowerSkills, manpowerEmployeeTypes);
    };

    const handleManpowerSkillChange = (skills: string[]) => {
        setManpowerSkills(skills);
        reloadFactoryManpower(manpowerStartDate, manpowerEndDate, manpowerLines, skills, manpowerEmployeeTypes);
    };

    const handleManpowerEmployeeTypeChange = (employeeTypes: string[]) => {
        setManpowerEmployeeTypes(employeeTypes);
        reloadFactoryManpower(manpowerStartDate, manpowerEndDate, manpowerLines, manpowerSkills, employeeTypes);
    };

    const handleAttendanceDateChange = async (start: Dayjs, end: Dayjs, presetKey?: string) => {
        setAttendanceStartDate(start);
        setAttendanceEndDate(end);
        const resolvedPreset = presetKey || 'Custom';
        setAttendancePreset(resolvedPreset);
        setAttendanceFilter(resolvedPreset);
        const from = start.format('YYYY-MM-DD');
        const to = end.format('YYYY-MM-DD');
        setAttendanceDates({ from, to });
        setAttendanceLoading(true);
        try {
            const weeklyPresentAbsent = await fetchWeeklyPresentAbsentChartData({
                filter_type: resolvedPreset,
                from_date: from,
                to_date: to,
            });
            setData((prev: any) => ({ ...prev, weekly_present_absent: weeklyPresentAbsent }));
        } catch (error) {
            console.error('Failed to update attendance chart:', error);
        } finally {
            setAttendanceLoading(false);
        }
    };

    const handleAttendanceResetDate = async () => {
        const end = dayjs();
        const start = dayjs().subtract(6, 'day');
        setAttendanceStartDate(start);
        setAttendanceEndDate(end);
        setAttendancePreset('Last 7 Days');
        setAttendanceFilter('Last 7 Days');
        const from = start.format('YYYY-MM-DD');
        const to = end.format('YYYY-MM-DD');
        setAttendanceDates({ from, to });
        setAttendanceLoading(true);
        try {
            const weeklyPresentAbsent = await fetchWeeklyPresentAbsentChartData({
                filter_type: 'Last 7 Days',
                from_date: from,
                to_date: to,
            });
            setData((prev: any) => ({ ...prev, weekly_present_absent: weeklyPresentAbsent }));
        } catch (error) {
            console.error('Failed to reset attendance chart:', error);
        } finally {
            setAttendanceLoading(false);
        }
    };

    const handleLineWiseDateChange = async (start: Dayjs, end: Dayjs, presetKey?: string) => {
        setLineWiseStartDate(start);
        setLineWiseEndDate(end);
        setLineWiseLoading(true);
        try {
            const startStr = start.format('YYYY-MM-DD');
            const endStr = end.format('YYYY-MM-DD');
            const wfAnalytics = await fetchWorkforceAnalytics(endStr, startStr, endStr);
            if (wfAnalytics) {
                setWorkforceData(wfAnalytics);
            }
        } catch (error) {
            console.error('Failed to update line-wise workforce analytics:', error);
        } finally {
            setLineWiseLoading(false);
        }
    };

    const handleLineWiseResetDate = async () => {
        const today = dayjs();
        setLineWiseStartDate(today);
        setLineWiseEndDate(today);
        setLineWiseLoading(true);
        try {
            const todayStr = today.format('YYYY-MM-DD');
            const wfAnalytics = await fetchWorkforceAnalytics(todayStr, todayStr, todayStr);
            if (wfAnalytics) {
                setWorkforceData(wfAnalytics);
            }
        } catch (error) {
            console.error('Failed to reset line-wise workforce analytics:', error);
        } finally {
            setLineWiseLoading(false);
        }
    };

    const loadData = useCallback(async (start?: Dayjs, end?: Dayjs, presetKey?: string) => {
        const s = start || selectedStartDate;
        const e = end || selectedEndDate;
        const startStr = s.format('YYYY-MM-DD');
        const endStr = e.format('YYYY-MM-DD');
        const isSingleDay = s.isSame(e, 'day');

        setChartLoading(true);
        try {
            const [
                hrData,
                stats,
                holidays,
                renewals,
                missingAttendanceChart,
                weeklyPresentChart,
                weeklyPresentAbsent,
                wfAnalytics
            ] = await Promise.all([
                fetchHRDashboardData(startStr, endStr),
                fetchAttendanceStats('today'),
                fetchMonthHolidays(s.month() + 1, s.year()),
                fetchUpcomingRenewals(),
                fetchMissingAttendanceChartData(),
                fetchWeeklyPresentChartData(),
                fetchWeeklyPresentAbsentChartData({
                    filter_type: attendancePreset,
                    from_date: attendanceStartDate.format('YYYY-MM-DD'),
                    to_date: attendanceEndDate.format('YYYY-MM-DD'),
                }),
                fetchWorkforceAnalytics(endStr, startStr, endStr)
            ]);

            setWorkforceData(wfAnalytics);

            setData({
                ...hrData,
                holidays,
                renewals,
                total_active_employees: hrData.total_active_employees ?? hrData.total_employees ?? 0,
                today_present: hrData.today_present ?? stats?.present ?? 0,
                today_absent: hrData.today_absent ?? stats?.absent ?? 0,
                present_today: hrData.today_present ?? stats?.present ?? 0,
                missing_attendance: stats?.missing || 0,
                missing_attendance_chart: missingAttendanceChart,
                weekly_present_chart: weeklyPresentChart,
                weekly_present_absent: weeklyPresentAbsent
            });
        } catch (error) {
            console.error('Failed to load HR dashboard data:', error);
        } finally {
            setLoading(false);
            setChartLoading(false);
        }
    }, [selectedStartDate, selectedEndDate]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleDateRangeChange = (start: Dayjs, end: Dayjs, presetKey?: string) => {
        setSelectedStartDate(start);
        setSelectedEndDate(end);
        loadData(start, end, presetKey);
    };

    const handleResetDateFilter = () => {
        const today = dayjs();
        setSelectedStartDate(today);
        setSelectedEndDate(today);
        loadData(today, today, 'Today');
    };

    if (loading) {
        return (
            <DashboardContent maxWidth="xl">
                <Box
                    sx={{
                        height: '70vh',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexDirection: 'column',
                    }}
                >
                    <Loader />
                </Box>
            </DashboardContent>
        );
    }

    const handleAttendanceFilterChange = async (filter: string, from?: string, to?: string) => {
        setAttendanceFilter(filter);
        if (from && to) {
            setAttendanceDates({ from, to });
        }
        setChartLoading(true);
        try {
            const weeklyPresentAbsent = await fetchWeeklyPresentAbsentChartData({
                filter_type: filter,
                from_date: from,
                to_date: to
            });
            setData((prev: any) => ({ ...prev, weekly_present_absent: weeklyPresentAbsent }));
        } catch (error) {
            console.error('Failed to update attendance chart:', error);
        } finally {
            setChartLoading(false);
        }
    };

    const handleMonthChange = async (date: Date) => {
        try {
            const holidays = await fetchMonthHolidays(date.getMonth() + 1, date.getFullYear());
            setData((prev: any) => ({ ...prev, holidays }));
        } catch (error) {
            console.error('Failed to update holidays:', error);
        }
    };

    return (
        <DashboardContent maxWidth="xl">
            <Box
                sx={{
                    mb: { xs: 3, md: 2 },
                    mt: 3,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <Typography variant="h4" sx={{ fontWeight: 800 }}>
                    Hello, {user?.full_name || 'HR User'}, Welcome back !
                </Typography>

                {/* <DateRangeFilterButton
                    startDate={selectedStartDate}
                    endDate={selectedEndDate}
                    onChange={handleDateRangeChange}
                    onReset={handleResetDateFilter}
                    disabled={chartLoading}
                /> */}
            </Box>

            {/* <DashboardEomCard /> */}

            <Grid container spacing={3}>
                {/* Announcements */}
                <Grid size={{ xs: 12 }}>
                    <HRAnnouncements
                        title="Latest Announcements"
                        list={data.announcements}
                    />
                </Grid>

                {/* Task Dashboard for CRM/Sales Roles */}
                {/* {hasCrmOrSalesRole && (
                    <Grid size={{ xs: 12 }}>
                        <HRTaskSummaryCards />
                    </Grid>
                )} */}

                {/* Summary Widgets */}
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <HRSummaryWidget
                        title="Total Active Employees"
                        total={data.total_active_employees ?? data.total_employees ?? 0}
                        loading={loading}
                        icon={<FaUsers />}
                        color="#3b82f6"
                    />
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <HRSummaryWidget
                        title={selectedStartDate.isSame(dayjs(), 'day') && selectedEndDate.isSame(dayjs(), 'day') ? "Today Present" : "Present"}
                        total={data.today_present ?? data.present_today ?? 0}
                        color="#10b981"
                        loading={loading || chartLoading}
                        icon={<FaUserCheck />}
                    />
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <HRSummaryWidget
                        title={selectedStartDate.isSame(dayjs(), 'day') && selectedEndDate.isSame(dayjs(), 'day') ? "Today Absent" : "Absent"}
                        total={data.today_absent ?? 0}
                        color="#f97316"
                        loading={loading || chartLoading}
                        icon={<FaUserXmark />}
                    />
                </Grid>

                {/* Separate Punching Status Indicators */}
                <Grid size={{ xs: 12, sm: 4 }}>
                    <HRSummaryWidget
                        title={selectedStartDate.isSame(dayjs(), 'day') && selectedEndDate.isSame(dayjs(), 'day') ? "Today Punching: Complete" : "Punching: Complete"}
                        total={data.punching_summary?.complete ?? 0}
                        color="#0ea5e9"
                        loading={loading || chartLoading}
                        icon={<FaFingerprint />}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                    <HRSummaryWidget
                        title={selectedStartDate.isSame(dayjs(), 'day') && selectedEndDate.isSame(dayjs(), 'day') ? "Today Punching: Missing OUT (Pending)" : "Punching: Missing OUT (Pending)"}
                        total={data.punching_summary?.missing_out ?? 0}
                        color="#f59e0b"
                        loading={loading || chartLoading}
                        icon={<FaUserClock />}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                    <HRSummaryWidget
                        title={selectedStartDate.isSame(dayjs(), 'day') && selectedEndDate.isSame(dayjs(), 'day') ? "Today Punching: Missing IN" : "Punching: Missing IN"}
                        total={data.punching_summary?.missing_in ?? 0}
                        color="#ef4444"
                        loading={loading || chartLoading}
                        icon={<FaTriangleExclamation />}
                    />
                </Grid>

                {/* Weekly Present/Absent Chart */}
                <Grid size={{ xs: 12 }}>
                    <WeeklyPresentAbsentChart
                        title="Attendance Summary (Present, Half Day, Absent & Missing)"
                        data={data.weekly_present_absent}
                        loading={loading || attendanceLoading}
                        startDate={attendanceStartDate}
                        endDate={attendanceEndDate}
                        preset={attendancePreset}
                        onDateChange={handleAttendanceDateChange}
                        onResetDate={handleAttendanceResetDate}
                    />
                </Grid>

                {/* Overall Factory Manpower Details */}
                <Grid size={{ xs: 12 }}>
                    <FactoryManpowerCard
                        data={data.factory_manpower}
                        loading={loading || chartLoading || manpowerLoading}
                        startDate={manpowerStartDate}
                        endDate={manpowerEndDate}
                        selectedLines={manpowerLines}
                        selectedSkills={manpowerSkills}
                        selectedEmployeeTypes={manpowerEmployeeTypes}
                        onDateChange={handleManpowerDateChange}
                        onResetDate={handleManpowerResetDate}
                        onLineChange={handleManpowerLineChange}
                        onSkillChange={handleManpowerSkillChange}
                        onEmployeeTypeChange={handleManpowerEmployeeTypeChange}
                    />
                </Grid>

                {/* Line-Wise Workforce & Attendance (Full Row) */}
                <Grid size={{ xs: 12 }}>
                    <LineWiseChart
                        data={workforceData?.line_wise || []}
                        loading={loading || chartLoading || lineWiseLoading}
                        startDate={lineWiseStartDate}
                        endDate={lineWiseEndDate}
                        onDateChange={handleLineWiseDateChange}
                        onResetDate={handleLineWiseResetDate}
                    />
                </Grid>

                {/* Department-Wise and Shift-Wise Distribution (Row below, sharing 50/50) */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <DepartmentWiseChart
                        data={workforceData?.department_wise || []}
                        loading={loading || chartLoading}
                    />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <ShiftWiseChart
                        data={workforceData?.shift_wise || []}
                        loading={loading || chartLoading}
                    />
                </Grid>

                {/* Workers Skill Matrix Chart */}
                <Grid size={{ xs: 12 }}>
                    <WorkersSkillMatrixChart
                        totalWorkers={workforceData?.skill_matrix?.total_workers || 0}
                        overall={workforceData?.skill_matrix?.overall || []}
                        lineMatrix={workforceData?.skill_matrix?.line_matrix || []}
                        departmentMatrix={workforceData?.skill_matrix?.department_matrix || []}
                        summary={workforceData?.skill_matrix?.summary || {}}
                        loading={loading || chartLoading}
                    />
                </Grid>

                {/* Missing Attendance Chart */}
                {/* <Grid size={{ xs: 12, md: 6 }}>
                    <MissingAttendanceChart
                        title="Missing Attendance"
                        subheader="Last 7 days"
                        data={data.missing_attendance_chart}
                    />
                </Grid> */}

                {/* Weekly Present Count Chart */}
                {/* <Grid size={{ xs: 12, md: 6 }}>
                    <WeeklyPresentChart
                        title="Weekly Present Count"
                        subheader="Current week (Mon-Sun)"
                        data={data.weekly_present_chart}
                    />
                </Grid> */}

                {/* Task Dashboard for HR Only Role */}
                {/* {isHrOnlyWithTaskAccess && (
                    <Grid size={{ xs: 12 }}>
                        <HRTaskSummaryCards />
                    </Grid>
                )} */}

                                {/* Continuous Absent (> 2 Days, Without Leave Application) */}
                <Grid size={{ xs: 12 }}>
                    <HRDashboardTable
                        title="Continuous Absent (> 2 Days)"
                        subheader="Active employees absent for more than 2 consecutive days from today without a Leave Application"
                        tableData={data.consecutive_absent_list || []}
                        totalCount={data.consecutive_absent_count ?? 0}
                        loading={loading}
                        enableControls
                        headLabel={[
                            { id: 'index', label: 'S.No' },
                            { id: 'employee_name', label: 'Employee Name' },
                            { id: 'employee_id', label: 'Employee ID' },
                            { id: 'department', label: 'Department' },
                            { id: 'absent_from', label: 'Absent Since' },
                            { id: 'consecutive_absent_days', label: 'Days' },
                        ]}
                        emptyMessage="No employees continuously absent for more than 2 days"
                    />
                </Grid>


                {/* Today's Leaves */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <HRDashboardTable
                        title="Today's Leave"
                        tableData={data.todays_leaves}
                        loading={loading}
                        headLabel={[
                            { id: 'index', label: 'S.No' },
                            { id: 'employee_name', label: 'Employee Name' },
                            { id: 'employee', label: 'Employee ID' },
                        ]}
                        emptyMessage="No leave today"
                    />
                </Grid>

                {/* Today's Birthdays */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <HRDashboardTable
                        title="Today's Birthdays"
                        tableData={data.todays_birthdays}
                        loading={loading}
                        headLabel={[
                            { id: 'index', label: 'S.No' },
                            { id: 'employee_name', label: 'Employee Name' },
                            { id: 'employee', label: 'Employee ID' },
                        ]}
                        emptyMessage="No birthdays today"
                    />
                </Grid>

                {/* Pending Leave Applications */}
                <Grid size={{ xs: 12 }}>
                    <HRDashboardTable
                        title="Pending Leave Applications"
                        tableData={data.pending_leaves_list}
                        totalCount={data.pending_leaves}
                        loading={loading}
                        viewAllPath="/leaves"
                        headLabel={[
                            { id: 'index', label: 'S.No' },
                            { id: 'employee_name', label: 'Employee Name' },
                            { id: 'leave_type', label: 'Type' },
                            { id: 'total_days', label: 'Days' },
                        ]}
                        emptyMessage="No pending leaves"
                    />
                </Grid>

                {/* Upcoming Renewals */}
                {/* <Grid size={{ xs: 12 }}>
                    <HRDashboardTable
                        title="Upcoming Renewals"
                        tableData={data.renewals || []}
                        headLabel={[
                            { id: 'index', label: 'S.No' },
                            { id: 'item_name', label: 'Item Name' },
                            { id: 'category', label: 'Category' },
                            { id: 'renewal_date', label: 'Renewal Date' },
                            { id: 'amount', label: 'Amount' },
                            { id: 'status', label: 'Status' },
                        ]}
                        emptyMessage="No upcoming renewals"
                    />
                </Grid> */}

                {/* Holiday Calendar */}
                <Grid size={{ xs: 12 }}>
                    <HRCalendar
                        title="Monthly Calendar"
                        subheader="Upcoming holidays for this month"
                        onDateChange={handleMonthChange}
                        events={(() => {
                            const mappedEvents = (data.holidays || []).map((h: any) => ({
                                title: h.description,
                                start: h.date || h.holiday_date,
                                color: '#FF4842'
                            }));
                            console.log('Mapped holiday events:', mappedEvents);
                            return mappedEvents;
                        })()}
                    />
                </Grid>
            </Grid>
        </DashboardContent>
    );
}
