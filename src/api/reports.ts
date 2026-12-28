import { frappeRequest, getAuthHeaders } from 'src/utils/csrf';
import { handleFrappeError } from 'src/utils/api-error-handler';

export async function runReport(reportName: string, filters: any = {}) {
    const headers = await getAuthHeaders();

    const res = await frappeRequest('/api/method/frappe.desk.query_report.run', {
        method: 'POST',
        headers,
        body: JSON.stringify({
            report_name: reportName,
            filters: JSON.stringify(filters),
        }),
    });

    if (!res.ok) {
        const json = await res.json();
        throw new Error(handleFrappeError(json, 'Failed to run report'));
    }

    const data = await res.json();
    return data.message;
}


export async function getReportFilters(reportName: string) {
    const res = await frappeRequest(`/api/method/frappe.desk.query_report.get_script?report_name=${reportName}`);

    if (!res.ok) {
        const error = await res.json();
        throw new Error(handleFrappeError(error, 'Failed to fetch report filters'));
    }

    const data = await res.json();
    return data.message;
}


export async function getDailyAttendanceSummary(date: string, loadAll: boolean = false) {
    const headers = await getAuthHeaders();

    const res = await frappeRequest(
        '/api/method/company.company.report.attendance_report.attendance_report.get_daily_attendance_summary',
        {
            method: 'POST',
            headers,
            body: JSON.stringify({ date, load_all: loadAll ? 1 : 0 }),
        }
    );

    if (!res.ok) {
        const json = await res.json();
        throw new Error(handleFrappeError(json, 'Failed to fetch daily attendance summary'));
    }

    const data = await res.json();
    return data.message;
}


export async function getDailyAttendanceByDepartment(date: string, department: string) {
    const headers = await getAuthHeaders();

    const res = await frappeRequest(
        '/api/method/company.company.report.attendance_report.attendance_report.get_daily_attendance_by_department',
        {
            method: 'POST',
            headers,
            body: JSON.stringify({ date, department }),
        }
    );

    if (!res.ok) {
        const json = await res.json();
        throw new Error(handleFrappeError(json, `Failed to fetch attendance for ${department}`));
    }

    const data = await res.json();
    return data.message;
}





export interface OvertimeReportSummary {
    total_employees_with_ot: number;
    ot_records_count: number;
    total_official_ot_minutes: number;
    total_extra_ot_minutes: number;
    total_official_ot_display: string;
    total_extra_ot_display: string;
}

export interface OvertimeEmployeeSummaryRow {
    employee: string;
    employee_name: string;
    employee_type: string;
    department: string;
    line_order: string;
    line_status?: string;
    date_of_joining?: string;
    gender?: string;
    ot_days: number;
    official_ot_minutes: number;
    extra_ot_minutes: number;
    official_ot_display: string;
    extra_ot_display: string;
}

export interface OvertimeDetailedLogRow {
    name: string;
    attendance_date: string;
    employee: string;
    employee_name: string;
    employee_type: string;
    department: string;
    line_order: string;
    line_status?: string;
    date_of_joining?: string;
    gender?: string;
    shift: string;
    in_time: string;
    out_time: string;
    working_hours_display: string;
    official_overtime: string;
    unofficial_overtime: string;
    official_ot_minutes: number;
    extra_ot_minutes: number;
    status: string;
}

export interface OvertimeReportResponse {
    from_date: string;
    to_date: string;
    summary: OvertimeReportSummary;
    employee_summary: OvertimeEmployeeSummaryRow[];
    detailed_logs: OvertimeDetailedLogRow[];
}

export async function fetchOvertimeReport(params?: {
    from_date?: string;
    to_date?: string;
    employee?: string[];
    employee_type?: string[];
    department?: string[];
    line_order?: string[];
    designation?: string[];
    shift?: string;
    min_ot?: string;
    max_ot?: string;
}): Promise<OvertimeReportResponse> {
    const query = new URLSearchParams();
    if (params?.from_date) query.append('from_date', params.from_date);
    if (params?.to_date) query.append('to_date', params.to_date);
    if (params?.employee && params.employee.length > 0) {
        query.append('employee', JSON.stringify(params.employee));
    }
    if (params?.employee_type && params.employee_type.length > 0) {
        query.append('employee_type', JSON.stringify(params.employee_type));
    }
    if (params?.department && params.department.length > 0) {
        query.append('department', JSON.stringify(params.department));
    }
    if (params?.line_order && params.line_order.length > 0) {
        query.append('line_order', JSON.stringify(params.line_order));
    }
    if (params?.designation && params.designation.length > 0) {
        query.append('designation', JSON.stringify(params.designation));
    }
    if (params?.shift && params.shift !== 'all') {
        query.append('shift', params.shift);
    }
    if (params?.min_ot) {
        query.append('min_ot', params.min_ot);
    }
    if (params?.max_ot) {
        query.append('max_ot', params.max_ot);
    }

    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await frappeRequest(`/api/method/company.company.frontend_api.get_overtime_report${qs}`);

    if (!res.ok) {
        const json = await res.json();
        throw new Error(handleFrappeError(json, 'Failed to fetch overtime report'));
    }

    const data = await res.json();
    return data.message;
}
