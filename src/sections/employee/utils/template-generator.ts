import dayjs from 'dayjs';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

import { getDoctypeList } from 'src/api/leads';

export interface SalaryComponentConfig {
    name: string;
    type: 'Earning' | 'Deduction';
}

export interface TemplateMasterOptions {
    department?: string[];
    designation?: string[];
    employee_type?: string[];
    line_order?: string[];
    line_status?: string[];
    shift?: string[];
    bus_travel_route?: string[];
    bus_route_point?: string[];
    blood_group?: string[];
}

export interface TemplateOptions {
    profileName: string; // 'Staff' | 'Driver' | 'Custom'
    earnings: string[];
    deductions: string[];
    includeSampleRow?: boolean;
    includeDropdowns?: boolean;
    masterOptions?: TemplateMasterOptions;
}

const DEFAULT_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const fetchMasterList = async (doctype: string): Promise<string[]> => {
    try {
        const res = await getDoctypeList(doctype, ['name']);
        if (Array.isArray(res)) {
            return res
                .map((item: any) => (typeof item === 'string' ? item : item?.name || ''))
                .map((s: string) => s.trim())
                .filter(Boolean);
        }
        return [];
    } catch (err) {
        console.warn(`Failed to fetch master list for ${doctype}:`, err);
        return [];
    }
};

export const STAFF_DEFAULT_EARNINGS = [
    'Basic Salary',
    'DA',
    'HRA',
    'Conveyance Allowance',
    'Medical Allowance',
    'Other Allowance',
];

export const STAFF_DEFAULT_DEDUCTIONS = [
    'PF',
    'ESI',
    'Professional Tax',
];

export const DRIVER_DEFAULT_EARNINGS = [
    'Basic Salary',
    'DA',
    'Driver Bata / Trip Allowance',
    'Overtime Allowance',
    'Special Allowance',
];

export const DRIVER_DEFAULT_DEDUCTIONS = [
    'PF',
    'ESI',
    'Loan Recovery',
];

// Definition of standard employee columns
export const PERSONAL_FIELDS = [
    { label: 'Employee ID *', key: 'name', sample: 'BEPL00001', width: 18, type: 'text' },
    { label: 'Employee Name *', key: 'employee_name', sample: 'Rajesh Kumar', width: 22, type: 'text' },
    { label: 'Father/Husband Name', key: 'father_husband_name', sample: 'Suresh Kumar', width: 20, type: 'text' },
    { label: 'Email', key: 'email', sample: 'rajesh.kumar@bbkexports.com', width: 28, type: 'text' },
    { label: 'Personal Email', key: 'personal_email', sample: 'rajesh.personal@gmail.com', width: 26, type: 'text' },
    { label: 'Personal Phone', key: 'phone', sample: '9876543210', width: 16, type: 'text' },
    { label: 'Office Phone', key: 'office_phone_number', sample: '044-2345678', width: 16, type: 'text' },
    { label: 'Date of Birth (DD-MM-YYYY)', key: 'dob', sample: '15-08-1992', width: 20, type: 'text' },
    { label: 'Blood Group', key: 'blood_group', sample: 'O+', width: 14, type: 'text' },
    { label: 'Gender (Male/Female/Other)', key: 'sex', sample: 'Male', width: 16, type: 'text' },
    { label: 'Marital Status', key: 'marital_status', sample: 'Married', width: 16, type: 'text' },
    { label: 'Qualification', key: 'qualification', sample: 'Graduate', width: 16, type: 'text' },
    { label: 'Aadhar Number', key: 'aadhar_number', sample: '123456789012', width: 18, type: 'text' },
    { label: 'Country', key: 'country', sample: 'India', width: 14, type: 'text' },
    { label: 'State', key: 'state', sample: 'Tamil Nadu', width: 16, type: 'text' },
    { label: 'City', key: 'city', sample: 'Chennai', width: 16, type: 'text' },
    { label: 'Full Address', key: 'full_address', sample: '123 Anna Salai, Chennai', width: 28, type: 'text' },
];

export const EMPLOYMENT_FIELDS = [
    { label: 'Department', key: 'department', sample: 'Production', width: 18, type: 'text' },
    { label: 'Designation', key: 'designation', sample: 'Staff Member', width: 18, type: 'text' },
    { label: 'Employee Type *', key: 'employee_type', sample: 'Staff - CTC', width: 18, type: 'text' },
    { label: 'Skill', key: 'skill', sample: '', width: 16, type: 'text' },
    { label: 'Skill Level', key: 'skill_level', sample: '', width: 16, type: 'text' },
    { label: 'Production Type', key: 'production_type', sample: 'Production', width: 16, type: 'text' },
    { label: 'Line Order', key: 'line_order', sample: '', width: 14, type: 'text' },
    { label: 'Line Status', key: 'line_status', sample: '', width: 16, type: 'text' },
    { label: 'Shift', key: 'shift', sample: 'General Shift', width: 16, type: 'text' },
    { label: 'Weekly Off', key: 'weekly_off', sample: 'Sunday', width: 16, type: 'text' },
    { label: 'Bus Travel Route', key: 'bus_travel_route', sample: '', width: 18, type: 'text' },
    { label: 'Bus Route Point', key: 'bus_route_point', sample: '', width: 18, type: 'text' },
    { label: 'Joining Date * (DD-MM-YYYY)', key: 'date_of_joining', sample: '01-04-2024', width: 20, type: 'text' },
    { label: 'Status * (Active/Inactive/Left)', key: 'status', sample: 'Active', width: 18, type: 'text' },
    { label: 'Date of Leaving', key: 'date_of_leaving', sample: '', width: 18, type: 'text' },
    { label: 'Skip Probation (Yes/No)', key: 'skip_probation', sample: 'No', width: 16, type: 'text' },
    { label: 'User Login Email', key: 'user', sample: '', width: 24, type: 'text' },
];

export const BANK_FIELDS = [
    { label: 'Bank Account', key: 'bank_account', sample: 'SBI - 123456789', width: 22, type: 'text' },
    { label: 'PF Number', key: 'pf_number', sample: 'TN/MAS/0012345/000/1234567', width: 22, type: 'text' },
    { label: 'UAN Number', key: 'uan_number', sample: '100123456789', width: 18, type: 'text' },
    { label: 'ESI Number', key: 'esi_no', sample: '51001234560001001', width: 20, type: 'text' },
    { label: 'PAN Number', key: 'pan_number', sample: 'ABCDE1234F', width: 16, type: 'text' },
];

export const BANK_ACCOUNT_SHEET_FIELDS = [
    { label: 'Employee ID *', key: 'referral_no', sample: 'BEPL00001', width: 18, type: 'text' },
    { label: 'Bank Account Name *', key: 'bank_account_name', sample: 'Salary Account', width: 24, type: 'text' },
    { label: 'Account Number *', key: 'account_number', sample: '123456789012', width: 22, type: 'text' },
    { label: 'Account Type', key: 'account_type', sample: 'Savings', width: 18, type: 'text' },
    { label: 'IFSC Code *', key: 'ifsc_code', sample: 'BARB0AMBATT', width: 18, type: 'text' },
];

export async function generateEmployeeExcelTemplate(options: TemplateOptions) {
    const { profileName, earnings, deductions, includeSampleRow = true, includeDropdowns = false } = options;

    // Resolve master values for the 8 dropdown fields only when includeDropdowns is enabled:
    // Department, Designation, Employee Type, Line, Shift, Bus – Travel Route, Bus Route Point and Blood Group
    const resolvedMasterOptions: TemplateMasterOptions = { ...(options.masterOptions || {}) };

    if (includeDropdowns) {
        const fetchTasks: Promise<void>[] = [];

        if (!resolvedMasterOptions.department || resolvedMasterOptions.department.length === 0) {
            fetchTasks.push(fetchMasterList('Department').then((vals) => { resolvedMasterOptions.department = vals; }));
        }
        if (!resolvedMasterOptions.designation || resolvedMasterOptions.designation.length === 0) {
            fetchTasks.push(fetchMasterList('Designation').then((vals) => { resolvedMasterOptions.designation = vals; }));
        }
        if (!resolvedMasterOptions.employee_type || resolvedMasterOptions.employee_type.length === 0) {
            fetchTasks.push(fetchMasterList('Employee Type').then((vals) => { resolvedMasterOptions.employee_type = vals; }));
        }
        if (!resolvedMasterOptions.line_order || resolvedMasterOptions.line_order.length === 0) {
            fetchTasks.push(fetchMasterList('Line Order').then((vals) => { resolvedMasterOptions.line_order = vals; }));
        }
        if (!resolvedMasterOptions.line_status || resolvedMasterOptions.line_status.length === 0) {
            fetchTasks.push(fetchMasterList('Line Status').then((vals) => { resolvedMasterOptions.line_status = vals; }));
        }
        if (!resolvedMasterOptions.shift || resolvedMasterOptions.shift.length === 0) {
            fetchTasks.push(fetchMasterList('Shift').then((vals) => { resolvedMasterOptions.shift = vals; }));
        }
        if (!resolvedMasterOptions.bus_travel_route || resolvedMasterOptions.bus_travel_route.length === 0) {
            fetchTasks.push(fetchMasterList('Bus Travel Route').then((vals) => { resolvedMasterOptions.bus_travel_route = vals; }));
        }
        if (!resolvedMasterOptions.bus_route_point || resolvedMasterOptions.bus_route_point.length === 0) {
            fetchTasks.push(
                getDoctypeList('Bus Route Point', ['point_name'])
                    .then((res) => {
                        if (Array.isArray(res)) {
                            const points = res
                                .map((item: any) => (typeof item === 'string' ? item : item?.point_name || item?.name || ''))
                                .map((s: string) => s.trim())
                                .filter(Boolean);
                            resolvedMasterOptions.bus_route_point = Array.from(new Set(points));
                        }
                    })
                    .catch((err) => {
                        console.warn('Failed to fetch Bus Route Point:', err);
                    })
            );
        }
        if (!resolvedMasterOptions.blood_group || resolvedMasterOptions.blood_group.length === 0) {
            fetchTasks.push(fetchMasterList('Blood Group').then((vals) => {
                resolvedMasterOptions.blood_group = vals.length > 0 ? vals : DEFAULT_BLOOD_GROUPS;
            }));
        }

        if (fetchTasks.length > 0) {
            await Promise.allSettled(fetchTasks);
        }

        if (!resolvedMasterOptions.blood_group || resolvedMasterOptions.blood_group.length === 0) {
            resolvedMasterOptions.blood_group = DEFAULT_BLOOD_GROUPS;
        }
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'BBK Exports';
    workbook.lastModifiedBy = 'BBK Exports';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Employee Import', {
        views: [{ showGridLines: true }],
    });

    const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    // Calculate total columns
    // Personal (16) + Employment (13) + Bank (5) + CTC (1) + Earnings (N) + Deductions (M)
    const personalColCount = PERSONAL_FIELDS.length;
    const employmentColCount = EMPLOYMENT_FIELDS.length;
    const bankColCount = BANK_FIELDS.length;
    const earningsColCount = earnings.length;
    const deductionsColCount = deductions.length;

    const totalCols = personalColCount + employmentColCount + bankColCount + 1 + earningsColCount + deductionsColCount;

    // Helper: Excel column letter
    const getColumnLetter = (colIdx: number): string => {
        let temp: number;
        let letter = '';
        let num = colIdx;
        while (num > 0) {
            temp = (num - 1) % 26;
            letter = String.fromCharCode(temp + 65) + letter;
            num = (num - temp - 1) / 26;
        }
        return letter;
    };

    // ----------------------------------------------------
    // Row 1: Company Banner
    // ----------------------------------------------------
    sheet.mergeCells(1, 1, 1, totalCols);
    const row1 = sheet.getCell('A1');
    row1.value = 'BBK EXPORTS PRIVATE LIMITED';
    row1.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    row1.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF059669' }, // Emerald main
    };
    row1.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 28;

    // ----------------------------------------------------
    // Row 2: Sub-header / Title
    // ----------------------------------------------------
    sheet.mergeCells(2, 1, 2, totalCols);
    const row2 = sheet.getCell('A2');
    row2.value = 'EMPLOYEE BULK IMPORT TEMPLATE (Fields marked with * are mandatory)';
    row2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    row2.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' },
    };
    row2.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 22;

    // ----------------------------------------------------
    // Row 3: Category Section Group Headers
    // ----------------------------------------------------
    let currentStartCol = 1;

    // 1. Personal Info
    sheet.mergeCells(3, currentStartCol, 3, currentStartCol + personalColCount - 1);
    const personalCatCell = sheet.getCell(3, currentStartCol);
    personalCatCell.value = 'PERSONAL INFORMATION';
    personalCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0369A1' } };
    personalCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } }; // Light sky blue
    personalCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += personalColCount;

    // 2. Employment Details
    sheet.mergeCells(3, currentStartCol, 3, currentStartCol + employmentColCount - 1);
    const empCatCell = sheet.getCell(3, currentStartCol);
    empCatCell.value = 'EMPLOYMENT DETAILS';
    empCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF15803D' } };
    empCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } }; // Light emerald
    empCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += employmentColCount;

    // 3. Financial & Bank
    sheet.mergeCells(3, currentStartCol, 3, currentStartCol + bankColCount - 1);
    const bankCatCell = sheet.getCell(3, currentStartCol);
    bankCatCell.value = 'FINANCIAL & BANK DETAILS';
    bankCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB45309' } };
    bankCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }; // Light amber
    bankCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += bankColCount;

    // 4. CTC
    const ctcCol = currentStartCol;
    const ctcCatCell = sheet.getCell(3, ctcCol);
    ctcCatCell.value = 'CTC';
    ctcCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4338CA' } };
    ctcCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } }; // Indigo
    ctcCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += 1;

    // 5. Earnings Components
    if (earningsColCount > 0) {
        sheet.mergeCells(3, currentStartCol, 3, currentStartCol + earningsColCount - 1);
        const earnCatCell = sheet.getCell(3, currentStartCol);
        earnCatCell.value = 'SALARY EARNINGS (MONTHLY)';
        earnCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF047857' } };
        earnCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
        earnCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
        currentStartCol += earningsColCount;
    }

    // 6. Deductions Components
    if (deductionsColCount > 0) {
        sheet.mergeCells(3, currentStartCol, 3, currentStartCol + deductionsColCount - 1);
        const dedCatCell = sheet.getCell(3, currentStartCol);
        dedCatCell.value = 'SALARY DEDUCTIONS (MONTHLY)';
        dedCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFBE123C' } };
        dedCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } };
        dedCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
        currentStartCol += deductionsColCount;
    }

    sheet.getRow(3).height = 22;

    // Apply borders to row 1, 2, 3
    for (let c = 1; c <= totalCols; c++) {
        sheet.getRow(1).getCell(c).border = thinBorder;
        sheet.getRow(2).getCell(c).border = thinBorder;
        sheet.getRow(3).getCell(c).border = thinBorder;
    }

    // ----------------------------------------------------
    // Row 4: Column Labels
    // ----------------------------------------------------
    const row4 = sheet.getRow(4);
    row4.height = 28;

    const columnDefs: { label: string; key: string; width: number; sample: string; type?: string }[] = [];

    PERSONAL_FIELDS.forEach(f => columnDefs.push({ ...f }));
    EMPLOYMENT_FIELDS.forEach(f => columnDefs.push({ ...f }));
    BANK_FIELDS.forEach(f => columnDefs.push({ ...f }));

    // CTC
    columnDefs.push({ label: 'CTC (Yearly)', key: 'ctc', sample: '25000', width: 16, type: 'currency' });

    // Earnings
    earnings.forEach(e => {
        columnDefs.push({ label: e, key: `earning_${e}`, sample: '10000', width: 16, type: 'currency' });
    });

    // Deductions
    deductions.forEach(d => {
        columnDefs.push({ label: d, key: `deduction_${d}`, sample: '1200', width: 16, type: 'currency' });
    });

    columnDefs.forEach((col, idx) => {
        const colNum = idx + 1;
        const cell = row4.getCell(colNum);
        cell.value = col.label;
        cell.font = { name: 'Calibri', size: 10, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;

        // Apply column-specific styling
        if (col.label.includes('*')) {
            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } }; // Red for required
        }

        const colObj = sheet.getColumn(colNum);
        colObj.width = col.width || 16;
        if (col.type === 'text' || col.key === 'phone' || col.key === 'office_phone_number') {
            colObj.numFmt = '@';
        }
    });

    // Pre-format data rows (up to 100 rows) as text format for text/phone fields and apply clean, consistent font styling
    for (let r = 5; r <= 100; r++) {
        const row = sheet.getRow(r);
        columnDefs.forEach((col, idx) => {
            const cell = row.getCell(idx + 1);
            if (col.type === 'text' || col.key === 'phone' || col.key === 'office_phone_number') {
                cell.numFmt = '@';
            }
            cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
            cell.alignment = { horizontal: col.type === 'currency' ? 'right' : 'left', vertical: 'middle' };
            cell.border = thinBorder;
        });
    }

    // ----------------------------------------------------
    // Row 5: Sample Row (if requested)
    // ----------------------------------------------------
    if (includeSampleRow) {
        const row5 = sheet.getRow(5);
        row5.height = 20;

        columnDefs.forEach((col, idx) => {
            const colNum = idx + 1;
            const cell = row5.getCell(colNum);
            cell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
            cell.alignment = { horizontal: col.type === 'currency' ? 'right' : 'left', vertical: 'middle' };
            cell.border = thinBorder;

            if (col.type === 'currency') {
                cell.value = parseFloat(col.sample) || 0;
                cell.numFmt = '#,##0.00';
            } else {
                cell.value = col.sample;
                if (col.type === 'text' || col.key === 'phone' || col.key === 'office_phone_number') {
                    cell.numFmt = '@';
                }
            }
        });
    }

    // ----------------------------------------------------
    // WORKSHEET 2: Bank Account Details
    // ----------------------------------------------------
    const bankSheet = workbook.addWorksheet('Bank Account Details', {
        views: [{ showGridLines: true }],
    });

    const bankCols = BANK_ACCOUNT_SHEET_FIELDS.length; // 5 columns

    // Row 1: Company Banner
    bankSheet.mergeCells(1, 1, 1, bankCols);
    const bankRow1 = bankSheet.getCell('A1');
    bankRow1.value = 'BBK EXPORTS PRIVATE LIMITED';
    bankRow1.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    bankRow1.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF059669' }, // Emerald main
    };
    bankRow1.alignment = { horizontal: 'center', vertical: 'middle' };
    bankSheet.getRow(1).height = 28;

    // Row 2: Sub-header / Title
    bankSheet.mergeCells(2, 1, 2, bankCols);
    const bankRow2 = bankSheet.getCell('A2');
    bankRow2.value = 'EMPLOYEE BANK ACCOUNT IMPORT TEMPLATE (Employee ID must match Employee Import)';
    bankRow2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    bankRow2.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' },
    };
    bankRow2.alignment = { horizontal: 'center', vertical: 'middle' };
    bankSheet.getRow(2).height = 22;

    // Row 3: Category Header
    bankSheet.mergeCells(3, 1, 3, bankCols);
    const bankSheetCatCell = bankSheet.getCell(3, 1);
    bankSheetCatCell.value = 'BANK ACCOUNT INFORMATION';
    bankSheetCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB45309' } };
    bankSheetCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }; // Light amber
    bankSheetCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    bankSheet.getRow(3).height = 22;

    // Apply borders to rows 1, 2, 3
    for (let c = 1; c <= bankCols; c++) {
        bankSheet.getRow(1).getCell(c).border = thinBorder;
        bankSheet.getRow(2).getCell(c).border = thinBorder;
        bankSheet.getRow(3).getCell(c).border = thinBorder;
    }

    // Row 4: Column Labels
    const bankRow4 = bankSheet.getRow(4);
    bankRow4.height = 28;

    BANK_ACCOUNT_SHEET_FIELDS.forEach((col, idx) => {
        const colNum = idx + 1;
        const cell = bankRow4.getCell(colNum);
        cell.value = col.label;
        cell.font = { name: 'Calibri', size: 10, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;

        if (col.label.includes('*')) {
            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } }; // Red for required
        }

        const bCol = bankSheet.getColumn(colNum);
        bCol.width = col.width || 18;
        bCol.numFmt = '@';
    });

    // Pre-format rows 5 to 100 for bank sheet
    for (let r = 5; r <= 100; r++) {
        const bRow = bankSheet.getRow(r);
        for (let c = 1; c <= bankCols; c++) {
            bRow.getCell(c).numFmt = '@';
        }
    }

    // Row 5: Sample Row (if requested)
    if (includeSampleRow) {
        const bankRow5 = bankSheet.getRow(5);
        bankRow5.height = 20;

        BANK_ACCOUNT_SHEET_FIELDS.forEach((col, idx) => {
            const colNum = idx + 1;
            const cell = bankRow5.getCell(colNum);
            cell.value = col.sample;
            cell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
            cell.alignment = { horizontal: 'left', vertical: 'middle' };
            cell.border = thinBorder;
            cell.numFmt = '@';
        });
    }

    // ----------------------------------------------------
    // WORKSHEET 3: Master Data for Dropdowns (Hidden)
    // ----------------------------------------------------
    if (includeDropdowns) {
        const masterSheet = workbook.addWorksheet('MasterData', {
            views: [{ showGridLines: true }],
        });
        masterSheet.state = 'hidden';

        // The requested master fields with dropdown functionality
        const DROPDOWN_MASTERS: { key: keyof TemplateMasterOptions; header: string }[] = [
            { key: 'department', header: 'Department' },
            { key: 'designation', header: 'Designation' },
            { key: 'employee_type', header: 'Employee Type' },
            { key: 'line_order', header: 'Line' },
            { key: 'line_status', header: 'Line Status' },
            { key: 'shift', header: 'Shift' },
            { key: 'bus_travel_route', header: 'Bus - Travel Route' },
            { key: 'bus_route_point', header: 'Bus Route Point' },
            { key: 'blood_group', header: 'Blood Group' },
        ];

        DROPDOWN_MASTERS.forEach((mField, mIdx) => {
            const masterColNum = mIdx + 1;
            const masterColLetter = getColumnLetter(masterColNum);
            const headerCell = masterSheet.getCell(1, masterColNum);
            headerCell.value = mField.header;
            headerCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E293B' } };

            const optionsList = (resolvedMasterOptions[mField.key] || []).filter(Boolean);
            optionsList.forEach((val, valIdx) => {
                const cell = masterSheet.getCell(valIdx + 2, masterColNum);
                cell.value = val;
                cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            });

            if (optionsList.length > 0) {
                const empColIdx = columnDefs.findIndex((c) => c.key === mField.key);
                if (empColIdx !== -1) {
                    const empColLetter = getColumnLetter(empColIdx + 1);
                    (sheet as any).dataValidations.add(`${empColLetter}5:${empColLetter}1000`, {
                        type: 'list',
                        allowBlank: true,
                        formulae: [`MasterData!$${masterColLetter}$2:$${masterColLetter}$${optionsList.length + 1}`],
                        showErrorMessage: true,
                        errorTitle: 'Invalid Selection',
                        error: `Please select a valid ${mField.header} from the dropdown list.`,
                        errorStyle: 'stop',
                    });
                }
            }
        });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const filename = `Employee_Bulk_Import_Template_${new Date().toISOString().slice(0, 10)}.xlsx`;
    saveAs(blob, filename);
}

export interface EmployeeOverallExportPayload {
    employees: any[];
    earning_components: string[];
    deduction_components: string[];
    bank_accounts: any[];
}

export async function exportEmployeesInTemplateFormat(payload: EmployeeOverallExportPayload) {
    const {
        employees = [],
        earning_components: earnings = [],
        deduction_components: deductions = [],
        bank_accounts: bankAccounts = [],
    } = payload;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'BBK Exports';
    workbook.lastModifiedBy = 'BBK Exports';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Employee Import', {
        views: [{ showGridLines: true }],
    });

    const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    const personalColCount = PERSONAL_FIELDS.length;
    const employmentColCount = EMPLOYMENT_FIELDS.length;
    const bankColCount = BANK_FIELDS.length;
    const earningsColCount = earnings.length;
    const deductionsColCount = deductions.length;
    const totalCols = personalColCount + employmentColCount + bankColCount + 1 + earningsColCount + deductionsColCount;

    // Row 1: Company Banner
    sheet.mergeCells(1, 1, 1, totalCols);
    const row1 = sheet.getCell('A1');
    row1.value = 'BBK EXPORTS PRIVATE LIMITED';
    row1.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    row1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };
    row1.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 28;

    // Row 2: Sub-header / Title
    sheet.mergeCells(2, 1, 2, totalCols);
    const row2 = sheet.getCell('A2');
    row2.value = 'EMPLOYEE OVERALL REPORT (Exported in Employee Bulk Import Template Format)';
    row2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    row2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    row2.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(2).height = 22;

    // Row 3: Category Section Group Headers
    let currentStartCol = 1;

    sheet.mergeCells(3, currentStartCol, 3, currentStartCol + personalColCount - 1);
    const personalCatCell = sheet.getCell(3, currentStartCol);
    personalCatCell.value = 'PERSONAL INFORMATION';
    personalCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0369A1' } };
    personalCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
    personalCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += personalColCount;

    sheet.mergeCells(3, currentStartCol, 3, currentStartCol + employmentColCount - 1);
    const empCatCell = sheet.getCell(3, currentStartCol);
    empCatCell.value = 'EMPLOYMENT DETAILS';
    empCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF15803D' } };
    empCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    empCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += employmentColCount;

    sheet.mergeCells(3, currentStartCol, 3, currentStartCol + bankColCount - 1);
    const bankCatCell = sheet.getCell(3, currentStartCol);
    bankCatCell.value = 'FINANCIAL & BANK DETAILS';
    bankCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB45309' } };
    bankCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    bankCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += bankColCount;

    const ctcCatCell = sheet.getCell(3, currentStartCol);
    ctcCatCell.value = 'CTC';
    ctcCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4338CA' } };
    ctcCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } };
    ctcCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    currentStartCol += 1;

    if (earningsColCount > 0) {
        sheet.mergeCells(3, currentStartCol, 3, currentStartCol + earningsColCount - 1);
        const earnCatCell = sheet.getCell(3, currentStartCol);
        earnCatCell.value = 'SALARY EARNINGS (MONTHLY)';
        earnCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF047857' } };
        earnCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
        earnCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
        currentStartCol += earningsColCount;
    }

    if (deductionsColCount > 0) {
        sheet.mergeCells(3, currentStartCol, 3, currentStartCol + deductionsColCount - 1);
        const dedCatCell = sheet.getCell(3, currentStartCol);
        dedCatCell.value = 'SALARY DEDUCTIONS (MONTHLY)';
        dedCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFBE123C' } };
        dedCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } };
        dedCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
        currentStartCol += deductionsColCount;
    }

    sheet.getRow(3).height = 22;
    for (let c = 1; c <= totalCols; c++) {
        sheet.getRow(1).getCell(c).border = thinBorder;
        sheet.getRow(2).getCell(c).border = thinBorder;
        sheet.getRow(3).getCell(c).border = thinBorder;
    }

    // Row 4: Column Labels
    const row4 = sheet.getRow(4);
    row4.height = 28;

    const columnDefs: { label: string; key: string; width: number; type?: string }[] = [];
    PERSONAL_FIELDS.forEach((f) => columnDefs.push({ label: f.label, key: f.key, width: f.width, type: f.type }));
    EMPLOYMENT_FIELDS.forEach((f) => columnDefs.push({ label: f.label, key: f.key, width: f.width, type: f.type }));
    BANK_FIELDS.forEach((f) => columnDefs.push({ label: f.label, key: f.key, width: f.width, type: f.type }));
    columnDefs.push({ label: 'CTC (Yearly)', key: 'ctc', width: 16, type: 'currency' });
    earnings.forEach((e) => columnDefs.push({ label: e, key: `earning_${e}`, width: 16, type: 'currency' }));
    deductions.forEach((d) => columnDefs.push({ label: d, key: `deduction_${d}`, width: 16, type: 'currency' }));

    columnDefs.forEach((col, idx) => {
        const colNum = idx + 1;
        const cell = row4.getCell(colNum);
        cell.value = col.label;
        cell.font = col.label.includes('*')
            ? { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } }
            : { name: 'Calibri', size: 10, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;

        const colObj = sheet.getColumn(colNum);
        colObj.width = col.width || 16;
        if (col.type === 'text' || col.key === 'phone' || col.key === 'office_phone_number') {
            colObj.numFmt = '@';
        }
    });

    const formatDateDDMMYYYY = (val: any) => {
        if (!val) return '';
        const d = dayjs(val);
        return d.isValid() ? d.format('DD-MM-YYYY') : String(val);
    };

    // Rows 5+: Employee Data
    employees.forEach((emp, empIdx) => {
        const rowNum = 5 + empIdx;
        const dataRow = sheet.getRow(rowNum);
        dataRow.height = 20;

        columnDefs.forEach((col, colIdx) => {
            const cell = dataRow.getCell(colIdx + 1);
            cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
            cell.border = thinBorder;
            if (empIdx % 2 === 1) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
            }

            if (col.key === 'ctc') {
                cell.value = Number(emp.ctc) || 0;
                cell.numFmt = '#,##0.00';
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
            } else if (col.key.startsWith('earning_')) {
                const compName = col.key.slice('earning_'.length);
                cell.value = Number(emp.earnings_map?.[compName]) || 0;
                cell.numFmt = '#,##0.00';
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
            } else if (col.key.startsWith('deduction_')) {
                const compName = col.key.slice('deduction_'.length);
                cell.value = Number(emp.deductions_map?.[compName]) || 0;
                cell.numFmt = '#,##0.00';
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
            } else if (col.key === 'dob' || col.key === 'date_of_joining' || col.key === 'date_of_leaving') {
                cell.value = formatDateDDMMYYYY(emp[col.key]);
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
                cell.numFmt = '@';
            } else if (col.key === 'skip_probation') {
                cell.value = emp.skip_probation ? 'Yes' : 'No';
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
                cell.numFmt = '@';
            } else {
                cell.value = emp[col.key] != null ? String(emp[col.key]) : '';
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
                cell.numFmt = '@';
            }
        });
    });

    // WORKSHEET 2: Bank Account Details
    const bankSheet = workbook.addWorksheet('Bank Account Details', {
        views: [{ showGridLines: true }],
    });

    const bankExportFields = [
        ...BANK_ACCOUNT_SHEET_FIELDS,
        { label: 'Bank Name', key: 'bank_name', width: 22, type: 'text' },
        { label: 'Branch', key: 'branch', width: 22, type: 'text' },
    ];
    const bankCols = bankExportFields.length;

    bankSheet.mergeCells(1, 1, 1, bankCols);
    const bankRow1 = bankSheet.getCell('A1');
    bankRow1.value = 'BBK EXPORTS PRIVATE LIMITED';
    bankRow1.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    bankRow1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };
    bankRow1.alignment = { horizontal: 'center', vertical: 'middle' };
    bankSheet.getRow(1).height = 28;

    bankSheet.mergeCells(2, 1, 2, bankCols);
    const bankRow2 = bankSheet.getCell('A2');
    bankRow2.value = 'EMPLOYEE BANK ACCOUNT DETAILS (Employee ID matches Employee Import)';
    bankRow2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    bankRow2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    bankRow2.alignment = { horizontal: 'center', vertical: 'middle' };
    bankSheet.getRow(2).height = 22;

    bankSheet.mergeCells(3, 1, 3, bankCols);
    const bankSheetCatCell = bankSheet.getCell(3, 1);
    bankSheetCatCell.value = 'BANK ACCOUNT INFORMATION';
    bankSheetCatCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB45309' } };
    bankSheetCatCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    bankSheetCatCell.alignment = { horizontal: 'center', vertical: 'middle' };
    bankSheet.getRow(3).height = 22;

    for (let c = 1; c <= bankCols; c++) {
        bankSheet.getRow(1).getCell(c).border = thinBorder;
        bankSheet.getRow(2).getCell(c).border = thinBorder;
        bankSheet.getRow(3).getCell(c).border = thinBorder;
    }

    const bankRow4 = bankSheet.getRow(4);
    bankRow4.height = 28;
    bankExportFields.forEach((col, idx) => {
        const colNum = idx + 1;
        const cell = bankRow4.getCell(colNum);
        cell.value = col.label;
        cell.font = col.label.includes('*')
            ? { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } }
            : { name: 'Calibri', size: 10, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;

        const bCol = bankSheet.getColumn(colNum);
        bCol.width = col.width || 18;
        bCol.numFmt = '@';
    });

    bankAccounts.forEach((ba, baIdx) => {
        const bRow = bankSheet.getRow(5 + baIdx);
        bRow.height = 20;
        bankExportFields.forEach((col, idx) => {
            const cell = bRow.getCell(idx + 1);
            cell.value = ba[col.key] != null ? String(ba[col.key]) : '';
            cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
            cell.alignment = { horizontal: 'left', vertical: 'middle' };
            cell.border = thinBorder;
            cell.numFmt = '@';
            if (baIdx % 2 === 1) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
            }
        });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const filename = `Employee_Overall_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
    saveAs(blob, filename);
}
