import { frappeRequest } from 'src/utils/csrf';

export interface SalarySlip {
    name: string;
    employee: string;
    employee_name: string;
    father_husband_name?: string;
    department?: string;
    designation?: string;
    pay_period_start: string;
    pay_period_end: string;
    gross_pay: number;
    net_pay: number;
    grand_net_pay: number;
    total_deduction: number;
    basic_pay?: number;
    hra?: number;
    conveyance_allowances?: number;
    medical_allowances?: number;
    other_allowances?: number;
    pf?: number;
    professional_tax?: number;
    health_insurance?: number;
    loan_recovery?: number;
    lop?: number;
    status: string;
    docstatus: number;
    creation?: string;
    modified?: string;
}

async function fetchFrappeList(params: {
    page: number;
    page_size: number;
    search?: string;
    filterValues?: Record<string, any>;
    orderBy?: string;
    order?: 'asc' | 'desc';
}) {
    const filters: any[] = [];
    const or_filters: any[] = [];

    if (params.search) {
        const cleanSearch = params.search.trim();
        or_filters.push(['Salary Slip', 'employee_name', 'like', `%${cleanSearch}%`]);
        or_filters.push(['Salary Slip', 'employee', 'like', `%${cleanSearch}%`]);
    }

    if (params.filterValues) {
        for (const [key, value] of Object.entries(params.filterValues)) {
            if (value !== undefined && value !== null && value !== '') {
                if (key === 'pay_period_start') {
                    filters.push(['Salary Slip', 'pay_period_start', '>=', value]);
                } else if (key === 'pay_period_end') {
                    filters.push(['Salary Slip', 'pay_period_end', '<=', value]);
                } else if (key === 'line') {
                    const lineVals = Array.isArray(value) ? value : [value];
                    if (lineVals.length > 0) {
                        try {
                            const empRes = await frappeRequest(
                                `/api/method/frappe.client.get_list?doctype=Employee&filters=${encodeURIComponent(
                                    JSON.stringify([['Employee', 'line_order', 'in', lineVals]])
                                )}&fields=${encodeURIComponent(JSON.stringify(['name']))}&limit_page_length=0`
                            );
                            const empJson = await empRes.json();
                            const empNames = (empJson?.message || []).map((e: any) => e.name);
                            if (empNames.length > 0) {
                                filters.push(['Salary Slip', 'employee', 'in', empNames]);
                            } else {
                                filters.push(['Salary Slip', 'employee', '=', '__NO_MATCH__']);
                            }
                        } catch (e) {
                            console.error('Failed to filter by line:', e);
                        }
                    }
                } else if (Array.isArray(value)) {
                    if (value.length > 0) {
                        filters.push(['Salary Slip', key, 'in', value]);
                    }
                } else if (key === 'bank_name') {
                    try {
                        const bankRes = await frappeRequest(
                            `/api/method/frappe.client.get_list?doctype=Bank Account&filters=${encodeURIComponent(
                                JSON.stringify([['Bank Account', 'bank_name', '=', value]])
                            )}&fields=${encodeURIComponent(JSON.stringify(['name']))}&limit_page_length=0`
                        );
                        const bankJson = await bankRes.json();
                        const accNames = (bankJson?.message || []).map((b: any) => b.name);
                        if (accNames.length > 0) {
                            filters.push(['Salary Slip', 'bank_account', 'in', accNames]);
                        } else {
                            filters.push(['Salary Slip', 'bank_account', '=', '__NO_MATCH__']);
                        }
                    } catch (e) {
                        console.error('Failed to filter by bank_name:', e);
                    }
                } else {
                    filters.push(['Salary Slip', key, '=', value]);
                }
            }
        }
    }

    const orderByParam = params.orderBy && params.order ? `${params.orderBy} ${params.order}` : "pay_period_start desc";

    const query = new URLSearchParams({
        doctype: 'Salary Slip',
        fields: JSON.stringify(["*"]),
        filters: JSON.stringify(filters),
        or_filters: JSON.stringify(or_filters),
        limit_start: String((params.page - 1) * params.page_size),
        limit_page_length: String(params.page_size),
        order_by: orderByParam
    });


    const [res, countRes] = await Promise.all([
        frappeRequest(`/api/method/frappe.client.get_list?${query.toString()}&_t=${Date.now()}`),
        frappeRequest(`/api/method/company.company.frontend_api.get_permitted_count?doctype=Salary Slip&filters=${encodeURIComponent(JSON.stringify(filters))}&or_filters=${encodeURIComponent(JSON.stringify(or_filters))}&_t=${Date.now()}`)
    ]);

    if (!res.ok) throw new Error("Failed to fetch salary slips");

    const data = await res.json();
    const countData = await countRes.json();

    return {
        data: data.message || [],
        total: countData.message || 0
    };
}

export const fetchSalarySlips = (params: any) => fetchFrappeList(params);

export async function fetchSalarySlipsWithDetails(params: {
    start_date?: string;
    end_date?: string;
    employee?: string | string[];
}) {
    let employeeParam: string | undefined;
    if (params.employee) {
        if (Array.isArray(params.employee)) {
            if (params.employee.length > 0) {
                employeeParam = JSON.stringify(params.employee);
            }
        } else if (params.employee !== 'all') {
            employeeParam = params.employee;
        }
    }

    const query = new URLSearchParams({
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
        ...(employeeParam && { employee: employeeParam }),
    });

    const res = await frappeRequest(`/api/method/company.company.api.get_salary_slips_with_child_tables?${query.toString()}&_t=${Date.now()}`);
    if (!res.ok) throw new Error("Failed to fetch detailed salary slips");
    const json = await res.json();
    return json.message || [];
}

export async function createSalarySlip(data: Partial<SalarySlip>) {
    const res = await frappeRequest("/api/method/frappe.client.insert", {
        method: "POST",
        body: JSON.stringify({ doc: { doctype: "Salary Slip", ...data } })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to create salary slip");
    return json.message;
}

export async function updateSalarySlip(name: string, data: Partial<SalarySlip>) {
    const res = await frappeRequest("/api/method/frappe.client.set_value", {
        method: "POST",
        body: JSON.stringify({
            doctype: "Salary Slip",
            name,
            fieldname: data
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to update salary slip");
    return json.message;
}

export async function saveSalarySlip(doc: any) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.save_salary_slip", {
        method: "POST",
        body: JSON.stringify({
            doc
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to save salary slip");
    return json.message;
}


export async function deleteSalarySlip(name: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.delete_salary_slip", {
        method: "POST",
        body: JSON.stringify({
            name
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to delete salary slip");
    return json.message;
}

export async function submitSalarySlip(name: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.submit_salary_slip", {
        method: "POST",
        body: JSON.stringify({ name })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to submit salary slip");
    return json.message;
}

export async function cancelSalarySlip(name: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.cancel_salary_slip", {
        method: "POST",
        body: JSON.stringify({ name })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to cancel salary slip");
    return json.message;
}



export async function getSalarySlip(name: string) {
    const res = await frappeRequest(`/api/method/frappe.client.get?doctype=Salary Slip&name=${encodeURIComponent(name)}&_t=${Date.now()}`);

    if (!res.ok) {
        throw new Error("Failed to fetch salary slip details");
    }

    return (await res.json()).message;
}

export async function getSalarySlipWithDetails(name: string) {
    const res = await frappeRequest(`/api/method/company.company.doctype.salary_slip.salary_slip.get_salary_slip_with_details?name=${encodeURIComponent(name)}&_t=${Date.now()}`);

    if (!res.ok) {
        throw new Error("Failed to fetch detailed salary slip");
    }

    return (await res.json()).message;
}

export async function getSalarySlipPermissions() {
    const res = await frappeRequest("/api/method/company.company.frontend_api.get_doc_permissions?doctype=Salary Slip");

    if (!res.ok) {
        return { read: false, write: false, delete: false };
    }

    return (await res.json()).message || { read: false, write: false, delete: false };
}

export function getSalarySlipDownloadUrl(name: string, format?: string) {
    const formatParam = format ? `&format=${encodeURIComponent(format)}` : '';
    return `/api/method/frappe.utils.print_format.download_pdf?doctype=Salary%20Slip&name=${encodeURIComponent(name)}${formatParam}`;
}

export function getBulkSalarySlip2in1Url(names: string[], format?: string) {
    const formatParam = format ? `&format=${encodeURIComponent(format)}` : '';
    return `/api/method/company.company.doctype.salary_slip.salary_slip.bulk_download_pdf_2in1?names=${encodeURIComponent(JSON.stringify(names))}${formatParam}`;
}

export async function previewSalarySlip(employee: string, start_date: string, end_date: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.preview_salary_slip", {
        method: "POST",
        body: JSON.stringify({ employee, start_date, end_date })
    });

    if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to preview salary slip");
    }

    return (await res.json()).message;
}

export async function calculateSalarySlipTDS(params: {
    employee: string;
    grand_gross_pay: number;
    pay_period_start: string;
    current_slip_name?: string;
    base_monthly_gross?: number;
}) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.calculate_salary_slip_tds", {
        method: "POST",
        body: JSON.stringify(params),
    });

    if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to calculate TDS");
    }

    return (await res.json()).message;
}

export async function recalculateSalarySlipEdit(params: {
    employee: string;
    start_date: string;
    end_date: string;
    earnings: any[];
    deductions: any[];
    attendance_overrides?: Record<string, any>;
}) {
    const res = await frappeRequest('/api/method/company.company.doctype.salary_slip.salary_slip.recalculate_salary_slip_edit', {
        method: 'POST',
        body: JSON.stringify(params),
    });

    if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to recalculate salary slip');
    }

    return (await res.json()).message;
}

export async function generateSalarySlipFromEmployee(employee: string, year: number, month: number, start_date?: string, end_date?: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.generate_salary_slips_from_employee", {
        method: "POST",
        body: JSON.stringify({
            year,
            month,
            employees: JSON.stringify([employee]),
            start_date,
            end_date
        })
    });


    if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to generate salary slip");
    }

    return (await res.json()).message;
}

export async function generateSalarySlipsForEmployees(year: number, month: number, employees: string[], start_date?: string, end_date?: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.generate_salary_slips_from_employee", {
        method: "POST",
        body: JSON.stringify({
            year,
            month,
            employees: JSON.stringify(employees),
            start_date,
            end_date
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to generate salary slips");
    return json.message;
}

export async function exportBobNeftFile(startDate?: string, endDate?: string, salarySlips?: string[]) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.export_bob_neft_file", {
        method: "POST",
        body: JSON.stringify({
            start_date: startDate,
            end_date: endDate,
            salary_slips: salarySlips ? JSON.stringify(salarySlips) : undefined
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to export BOB NEFT file");
    return json.message;
}

export async function exportChequeRegister(startDate?: string, endDate?: string, salarySlips?: string[]) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.export_cheque_register", {
        method: "POST",
        body: JSON.stringify({
            start_date: startDate,
            end_date: endDate,
            salary_slips: salarySlips ? JSON.stringify(salarySlips) : undefined
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to export Cheque Register");
    return json.message;
}

export async function getWagesReconciliationStatement(currentStartDate: string, currentEndDate: string, prevStartDate?: string, prevEndDate?: string) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.get_wages_reconciliation_statement", {
        method: "POST",
        body: JSON.stringify({
            current_start_date: currentStartDate,
            current_end_date: currentEndDate,
            prev_start_date: prevStartDate,
            prev_end_date: prevEndDate
        })
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to fetch reconciliation statement");
    return json.message;
}

export interface SalaryReconciliationParams {
    year?: number;
    month?: number;
    start_date?: string;
    end_date?: string;
    from_date?: string;
    to_date?: string;
    employee_type?: string;
    department?: string;
    amount_basis?: 'net_pay' | 'gross_pay' | 'earned_ctc';
    docstatus?: number | string;
}

export async function getSalaryReconciliationStatement(params: SalaryReconciliationParams) {
    const res = await frappeRequest("/api/method/company.company.doctype.salary_slip.salary_slip.get_salary_reconciliation_statement", {
        method: "POST",
        body: JSON.stringify(params)
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Failed to fetch salary reconciliation statement");
    return json.message;
}