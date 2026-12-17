import * as XLSX from 'xlsx';
import { useSnackbar } from 'notistack';
import { MuiTelInput } from 'mui-tel-input';
import { useState, useRef, useEffect } from 'react';

import Box from '@mui/material/Box';
import Step from '@mui/material/Step';
import Table from '@mui/material/Table';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import Stepper from '@mui/material/Stepper';
import { alpha } from '@mui/material/styles';
import MenuItem from '@mui/material/MenuItem';
import Checkbox from '@mui/material/Checkbox';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import StepLabel from '@mui/material/StepLabel';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TableContainer from '@mui/material/TableContainer';
import LinearProgress from '@mui/material/LinearProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';

import {
    validatePhoneNumber,
    isDialCodeOnlyPhone,
    cleanPhoneForDisplay,
    normalizeIdentityField,
    UNIQUE_EMPLOYEE_FIELDS,
    normalizePhoneForStorage,
    normalizePhoneComparisonKey,
    validateIdentityFieldFormat,
    EMPLOYEE_IDENTITY_FIELD_LABELS,
} from 'src/utils/employee-validation';

import { COMMON_COLORS } from 'src/theme';
import { getDoctypeList } from 'src/api/leads';
import { getBankDetailsByIfsc } from 'src/api/masters';
import { bulkImportEmployees } from 'src/api/employees';
import { fetchSalaryComponents } from 'src/api/hr-management';

import { Iconify } from 'src/components/iconify';

import { ShiftCreateDialog } from './shift-create-dialog';
import { EmployeeTemplateDialog } from './employee-template-dialog';
import { DepartmentCreateDialog } from './department-create-dialog';
import { BloodGroupCreateDialog } from './blood-group-create-dialog';
import { DesignationCreateDialog } from './designation-create-dialog';
import { EmployeeTypeCreateDialog } from './employee-type-create-dialog';
import { QualificationCreateDialog } from './qualification-create-dialog';
import { BankAccountDialog } from '../master/bank-account/bank-account-dialog';

const STEPS = ['Upload', 'Map Columns', 'Preview', 'Import'];

const GENDER_OPTIONS = ['Male', 'Female', 'Other'];
const MARITAL_STATUS_OPTIONS = ['Single', 'Married', 'Divorced', 'Widowed'];
const DEFAULT_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const filter = createFilterOptions();

const getFilterOptionsWithCreate = (createLabel: string) => (currentOptions: any[], params: any) => {
    const filtered = filter(currentOptions, params);
    const { inputValue } = params;
    const hasCreate = filtered.some((opt: any) =>
        (typeof opt === 'string' ? opt : opt?.name) === createLabel || opt?.isNew
    );
    if (!hasCreate) {
        filtered.push({
            inputValue: inputValue || '',
            name: createLabel,
            isNew: true,
        });
    }
    return filtered;
};

const renderOptionWithCreate = (createLabel: string) => (props: any, option: any) => {
    const { key, ...otherProps } = props;
    const isNew = option?.isNew || option === createLabel || option?.name === createLabel;
    return (
        <Box
            key={key || (isNew ? `create-${createLabel}` : (typeof option === 'string' ? option : option?.name))}
            component="li"
            {...otherProps}
            sx={{
                typography: 'body2',
                ...(isNew && {
                    color: 'primary.main',
                    fontWeight: 600,
                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                    borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                    mt: 0.5,
                    py: 1.5,
                    minHeight: '48px',
                    '&:hover': {
                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                    }
                })
            }}
        >
            {isNew ? (
                <Stack direction="row" alignItems="center" spacing={1.5}>
                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{createLabel}</Typography>
                </Stack>
            ) : (
                typeof option === 'string' ? option : option?.name
            )}
        </Box>
    );
};

const getOptionLabelWithCreate = (option: any) => {
    if (typeof option === 'string') return option;
    if (option?.isNew) return option.inputValue || '';
    if (option?.name) return option.name;
    return '';
};

const isOptionEqualToValueWithCreate = (option: any, val: any) => {
    const optVal = typeof option === 'string' ? option : option?.name;
    const testVal = typeof val === 'string' ? val : val?.name;
    return optVal === testVal;
};

const filterBankAccountOptions = (listOptions: any[], params: any) => {
    const { inputValue } = params;
    const filtered = listOptions.filter((option: any) => {
        const searchStr = (typeof option === 'string'
            ? option
            : `${option.bank_account_name || ''} ${option.account_number || ''} ${option.name || ''}`
        ).toLowerCase();
        return searchStr.includes((inputValue || '').toLowerCase());
    });

    const hasCreateOption = filtered.some((option: any) =>
        (typeof option === 'string' ? option : (option.bank_account_name || option.name)) === 'Create Bank Account' || option?.isNew
    );
    if (!hasCreateOption) {
        filtered.push({
            inputValue: inputValue || '',
            name: 'Create Bank Account',
            bank_account_name: 'Create Bank Account',
            isNew: true,
        });
    }
    return filtered;
};

const cleanPhoneField = (val: any): string => normalizePhoneForStorage(val, 'IN');

const collectSheetFieldCounts = (rows: any[]) => {
    const idCounts = new Map<string, number>();
    const uniqueCounts: Record<string, Map<string, number>> = {};
    UNIQUE_EMPLOYEE_FIELDS.forEach((f) => {
        uniqueCounts[f] = new Map<string, number>();
    });

    rows.forEach((row) => {
        const empId = String(row.name || row.employee_id || '').trim().toUpperCase();
        if (empId) {
            idCounts.set(empId, (idCounts.get(empId) || 0) + 1);
        }
        UNIQUE_EMPLOYEE_FIELDS.forEach((f) => {
            const key =
                f === 'phone'
                    ? normalizePhoneComparisonKey(row.phone, 'IN')
                    : normalizeIdentityField(f, row[f]);
            if (key) {
                uniqueCounts[f].set(key, (uniqueCounts[f].get(key) || 0) + 1);
            }
        });
    });

    return { idCounts, uniqueCounts };
};

const ALLOWED_GENDER_OPTIONS = ['Male', 'Female', 'Other'];
const ALLOWED_MARITAL_STATUS_OPTIONS = ['Single', 'Married', 'Other'];
const ALLOWED_PRODUCTION_TYPE_OPTIONS = ['Production', 'Non Production'];
const ALLOWED_WEEKLY_OFF_OPTIONS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const matchesMasterOption = (val: string, options: string[]): boolean => {
    const normalized = val.trim().toLowerCase();
    return options.some((opt) => String(opt || '').trim().toLowerCase() === normalized);
};

const validateImportEmployeeRow = (
    empRecord: any,
    sheetCounts: { idCounts: Map<string, number>; uniqueCounts: Record<string, Map<string, number>> },
    masterBankOptions: any[],
    masterFieldOptions?: {
        blood_group_master?: string[];
        department?: string[];
        designation?: string[];
        employee_type?: string[];
        line_order?: string[];
        line_status?: string[];
        shift?: string[];
        bus_travel_route?: string[];
        bus_route_point?: string[];
        bus_route_points_by_route?: Record<string, string[]>;
        skill?: string[];
        skill_level?: string[];
        skill_levels_by_skill?: Record<string, string[]>;
        qualification?: string[];
        user?: string[];
    }
): string[] => {
    const errors: string[] = [];
    const empDocName = String(empRecord.name || empRecord.employee_id || '').trim();

    if (!empDocName) {
        errors.push('Missing Employee ID');
    } else if ((sheetCounts.idCounts.get(empDocName.toUpperCase()) || 0) > 1) {
        errors.push('Duplicate Employee ID in sheet');
    }

    if (!empRecord.employee_name?.trim()) {
        errors.push('Missing Employee Name');
    }

    if (!empRecord.employee_type?.trim()) {
        errors.push('Missing Employee Type');
    }

    if (masterFieldOptions) {
        const masterChecks: Array<{ key: string; label: string; options?: string[] }> = [
            { key: 'blood_group', label: 'Blood Group', options: masterFieldOptions.blood_group_master },
            { key: 'department', label: 'Department', options: masterFieldOptions.department },
            { key: 'designation', label: 'Designation', options: masterFieldOptions.designation },
            { key: 'employee_type', label: 'Employee Type', options: masterFieldOptions.employee_type },
            { key: 'line_order', label: 'Line Order', options: masterFieldOptions.line_order },
            { key: 'line_status', label: 'Line Status', options: masterFieldOptions.line_status },
            { key: 'shift', label: 'Shift', options: masterFieldOptions.shift },
            { key: 'bus_travel_route', label: 'Bus Travel Route', options: masterFieldOptions.bus_travel_route },
            { key: 'skill', label: 'Skill', options: masterFieldOptions.skill },
            { key: 'qualification', label: 'Qualification', options: masterFieldOptions.qualification },
            { key: 'user', label: 'User Login Email', options: masterFieldOptions.user },
        ];

        for (const check of masterChecks) {
            const rawVal = String(empRecord[check.key] || '').trim();
            if (rawVal && Array.isArray(check.options) && !matchesMasterOption(rawVal, check.options)) {
                errors.push(`${check.label} '${rawVal}' not found in Masters`);
            }
        }

        const routeVal = String(empRecord.bus_travel_route || '').trim();
        const pointVal = String(empRecord.bus_route_point || '').trim();
        if (pointVal) {
            const routeKey = routeVal.toLowerCase();
            const routePoints = routeKey && masterFieldOptions.bus_route_points_by_route?.[routeKey]
                ? masterFieldOptions.bus_route_points_by_route[routeKey]
                : masterFieldOptions.bus_route_point;
            if (Array.isArray(routePoints) && !matchesMasterOption(pointVal, routePoints)) {
                errors.push(`Bus Route Point '${pointVal}' not found in Masters`);
            }
        }

        const skillVal = String(empRecord.skill || '').trim();
        const skillLevelVal = String(empRecord.skill_level || '').trim();
        if (skillLevelVal) {
            const skillKey = skillVal.toLowerCase();
            const skillLevelOpts = skillKey && masterFieldOptions.skill_levels_by_skill?.[skillKey]
                ? masterFieldOptions.skill_levels_by_skill[skillKey]
                : masterFieldOptions.skill_level;
            if (Array.isArray(skillLevelOpts) && !matchesMasterOption(skillLevelVal, skillLevelOpts)) {
                errors.push(`Skill Level '${skillLevelVal}' not found in Masters`);
            }
        }

        const selectChecks: Array<{ key: string; label: string; allowed: string[] }> = [
            { key: 'sex', label: 'Gender', allowed: ALLOWED_GENDER_OPTIONS },
            { key: 'marital_status', label: 'Marital Status', allowed: ALLOWED_MARITAL_STATUS_OPTIONS },
            { key: 'production_type', label: 'Production Type', allowed: ALLOWED_PRODUCTION_TYPE_OPTIONS },
            { key: 'weekly_off', label: 'Weekly Off', allowed: ALLOWED_WEEKLY_OFF_OPTIONS },
        ];

        for (const check of selectChecks) {
            const rawVal = String(empRecord[check.key] || '').trim();
            if (rawVal && !matchesMasterOption(rawVal, check.allowed)) {
                errors.push(`${check.label} '${rawVal}' not valid (allowed: ${check.allowed.join(', ')})`);
            }
        }
    }

    const hasBankDetails = Boolean(
        empRecord.bank_details ||
        (empRecord.bank_account && String(empRecord.bank_account).trim() !== '') ||
        (empRecord.account_number && String(empRecord.account_number).trim() !== '')
    );
    if (hasBankDetails) {
        const matchedMaster = matchMasterBankAccount(
            empRecord.bank_details,
            empRecord.bank_account,
            masterBankOptions
        );
        const hasNewBankCreateInfo = Boolean(
            empRecord.bank_details &&
            String(empRecord.bank_details.account_number || empRecord.account_number || '').trim()
        );
        if (!matchedMaster && !hasNewBankCreateInfo) {
            const displayBank =
                (empRecord.bank_details?.bank_name && empRecord.bank_details?.account_number
                    ? `${empRecord.bank_details.bank_name} (${empRecord.bank_details.account_number})`
                    : empRecord.bank_details?.bank_name) ||
                empRecord.bank_details?.bank_account_name ||
                empRecord.bank_details?.account_number ||
                empRecord.bank_account ||
                'Specified';
            errors.push(`Bank Account '${displayBank}' not found in master Bank Account List`);
        }
    }

    for (const phoneField of ['phone', 'office_phone_number'] as const) {
        const phoneErr = validatePhoneNumber(
            empRecord[phoneField],
            EMPLOYEE_IDENTITY_FIELD_LABELS[phoneField],
            { defaultCountry: 'IN' }
        );
        if (phoneErr) {
            errors.push(phoneErr);
        }
    }

    for (const idField of ['aadhar_number', 'pan_number', 'uan_number', 'esi_no'] as const) {
        const fmtErr = validateIdentityFieldFormat(idField, empRecord[idField]);
        if (fmtErr) {
            errors.push(fmtErr);
        }
    }

    for (const uniqueField of UNIQUE_EMPLOYEE_FIELDS) {
        const key =
            uniqueField === 'phone'
                ? normalizePhoneComparisonKey(empRecord.phone, 'IN')
                : normalizeIdentityField(uniqueField, empRecord[uniqueField]);
        if (key && (sheetCounts.uniqueCounts[uniqueField]?.get(key) || 0) > 1) {
            const label = EMPLOYEE_IDENTITY_FIELD_LABELS[uniqueField] || uniqueField;
            errors.push(`Duplicate ${label} in sheet`);
        }
    }

    return errors;
};

const matchMasterBankAccount = (
    bankDetails: any,
    bankAccountField: string | undefined,
    masterAccounts: any[]
) => {
    if (!masterAccounts || masterAccounts.length === 0) return null;

    const targetAcctNo = String(bankDetails?.account_number || '').trim().toLowerCase();
    const targetAcctName = String(bankDetails?.bank_account_name || '').trim().toLowerCase();
    const targetRaw = String(bankAccountField || '').trim().toLowerCase();

    // 1. Strict account_number priority: never fall back to name/IFSC when an account number is supplied
    if (targetAcctNo) {
        const found = masterAccounts.find((acc: any) => {
            const accNum = String(acc.account_number || acc.name || '').trim().toLowerCase();
            return accNum === targetAcctNo;
        });
        return found || null;
    }

    // 2. Match by bank_account_name only when no account_number is supplied
    if (targetAcctName) {
        const found = masterAccounts.find((acc: any) => {
            const nameStr = String(acc.bank_account_name || '').trim().toLowerCase();
            return nameStr === targetAcctName;
        });
        if (found) return found;
    }

    // 3. Match by raw field bank_account only when no account_number is supplied
    if (targetRaw) {
        const found = masterAccounts.find((acc: any) => {
            const accNum = String(acc.account_number || acc.name || '').trim().toLowerCase();
            const nameStr = String(acc.bank_account_name || '').trim().toLowerCase();
            return accNum === targetRaw || nameStr === targetRaw;
        });
        if (found) return found;
    }

    return null;
};

// Available standard target fields for mapping
const STANDARD_TARGET_FIELDS = [
    { value: 'name', label: 'Employee ID (Document Name) *', reqd: true },
    { value: 'employee_id', label: 'Employee ID (Legacy)', reqd: false },
    { value: 'employee_name', label: 'Employee Name *', reqd: true },
    { value: 'email', label: 'Email', reqd: false },
    { value: 'date_of_joining', label: 'Joining Date *', reqd: true },
    { value: 'status', label: 'Status *', reqd: true },
    { value: 'father_husband_name', label: 'Father/Husband Name' },
    { value: 'personal_email', label: 'Personal Email' },
    { value: 'phone', label: 'Personal Phone Number' },
    { value: 'office_phone_number', label: 'Office Phone Number' },
    { value: 'dob', label: 'Date of Birth' },
    { value: 'blood_group', label: 'Blood Group' },
    { value: 'sex', label: 'Gender' },
    { value: 'marital_status', label: 'Marital Status' },
    { value: 'qualification', label: 'Qualification' },
    { value: 'aadhar_number', label: 'Aadhar Number' },
    { value: 'country', label: 'Country' },
    { value: 'state', label: 'State' },
    { value: 'city', label: 'City' },
    { value: 'full_address', label: 'Full Address' },
    { value: 'department', label: 'Department' },
    { value: 'designation', label: 'Designation' },
    { value: 'employee_type', label: 'Employee Type *', reqd: true },
    { value: 'skill', label: 'Skill' },
    { value: 'skill_level', label: 'Skill Level' },
    { value: 'production_type', label: 'Production Type' },
    { value: 'line_order', label: 'Line Order' },
    { value: 'line_status', label: 'Line Status' },
    { value: 'shift', label: 'Shift' },
    { value: 'weekly_off', label: 'Weekly Off' },
    { value: 'bus_travel_route', label: 'Bus - Travel Route' },
    { value: 'bus_route_point', label: 'Bus Route Point' },
    { value: 'date_of_leaving', label: 'Date of Leaving' },
    { value: 'skip_probation', label: 'Skip Probation' },
    { value: 'user', label: 'User Login Email' },
    { value: 'bank_account', label: 'Bank Account' },
    { value: 'pf_number', label: 'PF Number' },
    { value: 'uan_number', label: 'UAN Number' },
    { value: 'esi_no', label: 'ESI Number' },
    { value: 'pan_number', label: 'PAN Number' },
    { value: 'ctc', label: 'CTC (Yearly)' },
];

type Props = {
    open: boolean;
    onClose: VoidFunction;
    onSuccess: VoidFunction;
};

export function EmployeeImportDialog({ open, onClose, onSuccess }: Props) {
    const { enqueueSnackbar } = useSnackbar();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [activeStep, setActiveStep] = useState(0);
    const [file, setFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [openTemplateDialog, setOpenTemplateDialog] = useState(false);

    // Raw parsed data
    const [sheetHeaders, setSheetHeaders] = useState<string[]>([]);
    const [sheetRows, setSheetRows] = useState<any[][]>([]);
    const [columnMapping, setColumnMapping] = useState<Record<number, string>>({});
    const [hiddenIndices, setHiddenIndices] = useState<number[]>([]);
    const [knownSalaryComponents, setKnownSalaryComponents] = useState<any[]>([]);

    // Processed data for preview
    const [previewRows, setPreviewRows] = useState<any[]>([]);
    const [parsedBankMap, setParsedBankMap] = useState<Record<string, any>>({});
    const [updateExisting, setUpdateExisting] = useState(false);

    // Edit modal state
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<any>(null);
    const [newEarningName, setNewEarningName] = useState('');
    const [newEarningAmount, setNewEarningAmount] = useState('');
    const [newDeductionName, setNewDeductionName] = useState('');
    const [newDeductionAmount, setNewDeductionAmount] = useState('');

    // Import execution state
    const [progress, setProgress] = useState(0);
    const [importResult, setImportResult] = useState<{
        success: boolean;
        total_records: number;
        created_count: number;
        updated_count: number;
        error_count: number;
        errors: string[];
    } | null>(null);

    // Create dialog states
    const [openDepartmentCreate, setOpenDepartmentCreate] = useState(false);
    const [departmentSearch, setDepartmentSearch] = useState('');

    const [openBloodGroupCreate, setOpenBloodGroupCreate] = useState(false);
    const [bloodGroupSearch, setBloodGroupSearch] = useState('');

    const [openQualificationCreate, setOpenQualificationCreate] = useState(false);
    const [qualificationSearch, setQualificationSearch] = useState('');

    const [openDesignationCreate, setOpenDesignationCreate] = useState(false);
    const [designationSearch, setDesignationSearch] = useState('');

    const [openEmployeeTypeCreate, setOpenEmployeeTypeCreate] = useState(false);
    const [employeeTypeSearch, setEmployeeTypeSearch] = useState('');

    const [openShiftCreate, setOpenShiftCreate] = useState(false);
    const [shiftSearch, setShiftSearch] = useState('');

    const [openBankAccountCreate, setOpenBankAccountCreate] = useState(false);

    // Master options for edit dialog autocomplete
    const [fieldOptions, setFieldOptions] = useState<{
        blood_group: string[];
        blood_group_master: string[];
        department: string[];
        designation: string[];
        employee_type: string[];
        line_order: string[];
        line_status: string[];
        shift: string[];
        bus_travel_route: string[];
        bus_route_point: string[];
        bus_route_points_by_route: Record<string, string[]>;
        skill: string[];
        skill_level: string[];
        skill_levels_by_skill: Record<string, string[]>;
        qualification: string[];
        user: string[];
        bank_account: any[];
    }>({
        blood_group: DEFAULT_BLOOD_GROUPS,
        blood_group_master: [],
        department: [],
        designation: [],
        employee_type: [],
        line_order: [],
        line_status: [],
        shift: [],
        bus_travel_route: [],
        bus_route_point: [],
        bus_route_points_by_route: {},
        skill: [],
        skill_level: [],
        skill_levels_by_skill: {},
        qualification: [],
        user: [],
        bank_account: [],
    });

    useEffect(() => {
        if (open) {
            fetchSalaryComponents()
                .then((data) => setKnownSalaryComponents(data || []))
                .catch((err) => console.error('Failed to prefetch salary components:', err));

            Promise.allSettled([
                getDoctypeList('Department', ['name']),
                getDoctypeList('Designation', ['name', 'designation_name']),
                getDoctypeList('Employee Type', ['name', 'employee_type']),
                getDoctypeList('Shift', ['name', 'shift_name']),
                getDoctypeList('Blood Group', ['name', 'blood_group']),
                getDoctypeList('Qualification', ['name', 'qualification']),
                getDoctypeList('Bank Account', ['name', 'bank_account_name', 'account_number', 'bank_name', 'branch', 'ifsc_code']),
                getDoctypeList('Line Order', ['name']),
                getDoctypeList('Line Status', ['name', 'line_status_name']),
                getDoctypeList('Bus Travel Route', ['name', 'route_name']),
                getDoctypeList('Bus Route Point', ['point_name', 'parent']),
                getDoctypeList('User', ['name', 'email']),
                getDoctypeList('Skill', ['name', 'skill_name']),
                getDoctypeList('Skill Level', ['level_name', 'parent']),
            ]).then(([deptRes, desigRes, typeRes, shiftRes, bgRes, qualRes, bankRes, lineRes, lineStatusRes, routeRes, pointRes, userRes, skillRes, skillLevelRes]) => {
                const depts = deptRes.status === 'fulfilled' && Array.isArray(deptRes.value)
                    ? deptRes.value.map((d: any) => d.name).filter(Boolean)
                    : [];
                const desigs = desigRes.status === 'fulfilled' && Array.isArray(desigRes.value)
                    ? desigRes.value.map((d: any) => d.designation_name || d.name).filter(Boolean)
                    : [];
                const types = typeRes.status === 'fulfilled' && Array.isArray(typeRes.value)
                    ? typeRes.value.map((t: any) => t.employee_type || t.name).filter(Boolean)
                    : [];
                const shifts = shiftRes.status === 'fulfilled' && Array.isArray(shiftRes.value)
                    ? shiftRes.value.map((s: any) => s.shift_name || s.name).filter(Boolean)
                    : [];
                const customBgs = bgRes.status === 'fulfilled' && Array.isArray(bgRes.value)
                    ? bgRes.value.map((b: any) => b.blood_group || b.name).filter(Boolean)
                    : [];
                const bgs = Array.from(new Set([...customBgs, ...DEFAULT_BLOOD_GROUPS]));
                const quals = qualRes.status === 'fulfilled' && Array.isArray(qualRes.value)
                    ? qualRes.value.map((q: any) => q.qualification || q.name).filter(Boolean)
                    : [];
                const banks = bankRes.status === 'fulfilled' && Array.isArray(bankRes.value)
                    ? bankRes.value
                    : [];
                const lines = lineRes.status === 'fulfilled' && Array.isArray(lineRes.value)
                    ? lineRes.value.map((l: any) => l.name).filter(Boolean)
                    : [];
                const lineStatuses = lineStatusRes.status === 'fulfilled' && Array.isArray(lineStatusRes.value)
                    ? lineStatusRes.value.map((ls: any) => ls.line_status_name || ls.name).filter(Boolean)
                    : [];
                const routes = routeRes.status === 'fulfilled' && Array.isArray(routeRes.value)
                    ? routeRes.value.flatMap((r: any) => [r.name, r.route_name]).filter(Boolean)
                    : [];
                const allPoints: string[] = [];
                const pointsByRoute: Record<string, string[]> = {};
                if (pointRes.status === 'fulfilled' && Array.isArray(pointRes.value)) {
                    pointRes.value.forEach((p: any) => {
                        const pt = String(p?.point_name || p?.name || '').trim();
                        const parent = String(p?.parent || '').trim().toLowerCase();
                        if (pt) {
                            allPoints.push(pt);
                            if (parent) {
                                if (!pointsByRoute[parent]) pointsByRoute[parent] = [];
                                pointsByRoute[parent].push(pt);
                            }
                        }
                    });
                }
                const users = userRes.status === 'fulfilled' && Array.isArray(userRes.value)
                    ? userRes.value.flatMap((u: any) => [u.name, u.email]).filter(Boolean)
                    : [];
                const skills = skillRes.status === 'fulfilled' && Array.isArray(skillRes.value)
                    ? skillRes.value.flatMap((s: any) => [s.name, s.skill_name]).filter(Boolean)
                    : [];
                const allSkillLevels: string[] = [];
                const skillLevelsBySkill: Record<string, string[]> = {};
                if (skillLevelRes.status === 'fulfilled' && Array.isArray(skillLevelRes.value)) {
                    skillLevelRes.value.forEach((sl: any) => {
                        const lvl = String(sl?.level_name || sl?.name || '').trim();
                        const parent = String(sl?.parent || '').trim().toLowerCase();
                        if (lvl) {
                            allSkillLevels.push(lvl);
                            if (parent) {
                                if (!skillLevelsBySkill[parent]) skillLevelsBySkill[parent] = [];
                                skillLevelsBySkill[parent].push(lvl);
                            }
                        }
                    });
                }

                setFieldOptions({
                    blood_group: bgs,
                    blood_group_master: Array.from(new Set(customBgs)),
                    department: Array.from(new Set(depts)),
                    designation: Array.from(new Set(desigs)),
                    employee_type: Array.from(new Set(types)),
                    line_order: Array.from(new Set(lines)),
                    line_status: Array.from(new Set(lineStatuses)),
                    shift: Array.from(new Set(shifts)),
                    bus_travel_route: Array.from(new Set(routes)),
                    bus_route_point: Array.from(new Set(allPoints)),
                    bus_route_points_by_route: pointsByRoute,
                    skill: Array.from(new Set(skills)),
                    skill_level: Array.from(new Set(allSkillLevels)),
                    skill_levels_by_skill: skillLevelsBySkill,
                    qualification: Array.from(new Set(quals)),
                    user: Array.from(new Set(users)),
                    bank_account: banks,
                });
            }).catch((err) => console.error('Failed to prefetch master options:', err));
        }
    }, [open]);

    const resetState = () => {
        setActiveStep(0);
        setFile(null);
        setLoading(false);
        setError('');
        setSheetHeaders([]);
        setSheetRows([]);
        setColumnMapping({});
        setHiddenIndices([]);
        setPreviewRows([]);
        setParsedBankMap({});
        setUpdateExisting(false);
        setEditingIndex(null);
        setEditForm(null);
        setProgress(0);
        setImportResult(null);
        setIsDragging(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleClose = () => {
        if (!loading) {
            resetState();
            onClose();
        }
    };

    // ----------------------------------------------------
    // STEP 0: Upload & Parse File
    // ----------------------------------------------------
    const validateAndSetFile = (selected?: File | null) => {
        if (!selected) return;
        const ext = selected.name.split('.').pop()?.toLowerCase() || '';
        if (!['csv', 'xlsx', 'xls'].includes(ext)) {
            setError('Please upload a valid CSV or Excel (.csv, .xlsx, .xls) file.');
            return;
        }
        setFile(selected);
        setError('');
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        validateAndSetFile(selected);
    };

    const handleDragEnter = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragging) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget.contains(e.relatedTarget as Node)) {
            return;
        }
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const droppedFile = e.dataTransfer?.files?.[0];
        validateAndSetFile(droppedFile);
    };

    const handleUpload = () => {
        if (!file) return;
        setLoading(true);
        setError('');

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target?.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array', cellDates: true });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const rawGrid: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

                if (!rawGrid || rawGrid.length === 0) {
                    setError('The uploaded Excel file is empty.');
                    setLoading(false);
                    return;
                }

                // Intelligently find header row (look for "Employee ID" or "Employee Name" or "Name")
                let headerRowIdx = 0;
                for (let r = 0; r < Math.min(rawGrid.length, 10); r++) {
                    const rowText = (rawGrid[r] || []).map((c) => String(c).toLowerCase().trim()).join(' ');
                    if (rowText.includes('employee id') || rowText.includes('employee name') || (rowText.includes('name') && rowText.includes('email'))) {
                        headerRowIdx = r;
                        break;
                    }
                }

                const rawHeaders = (rawGrid[headerRowIdx] || []).map((h) => String(h || '').trim());
                while (rawHeaders.length > 0 && !rawHeaders[rawHeaders.length - 1]) {
                    rawHeaders.pop();
                }

                const dataRows = rawGrid.slice(headerRowIdx + 1).filter((row) => {
                    const hasData = row.some((c) => String(c).trim().length > 0);
                    return hasData;
                });

                if (dataRows.length === 0) {
                    setError('No employee data rows found in the sheet.');
                    setLoading(false);
                    return;
                }

                setSheetHeaders(rawHeaders);
                setSheetRows(dataRows);

                // Parse Bank Account Details sheet if available
                const bankMap: Record<string, any> = {};
                const bankSheetName = workbook.SheetNames.find((name, idx) => {
                    if (idx === 0) return false;
                    const lower = name.toLowerCase();
                    return lower.includes('bank') || lower.includes('account');
                });

                const bankSheetToUse = bankSheetName
                    ? workbook.Sheets[bankSheetName]
                    : workbook.SheetNames.length > 1
                      ? workbook.Sheets[workbook.SheetNames[1]]
                      : null;

                if (bankSheetToUse) {
                    const rawBankGrid: any[][] = XLSX.utils.sheet_to_json(bankSheetToUse, { header: 1, defval: '' });
                    if (rawBankGrid && rawBankGrid.length > 0) {
                        let bHeaderRowIdx = -1;
                        for (let r = 0; r < Math.min(rawBankGrid.length, 10); r++) {
                            const row = rawBankGrid[r] || [];
                            const nonBlankCells = row.filter((c) => String(c !== undefined && c !== null ? c : '').trim().length > 0);
                            const rowText = row.map((c) => String(c || '').toLowerCase().trim()).join(' ');
                            if (
                                nonBlankCells.length >= 3 &&
                                (rowText.includes('employee id') || rowText.includes('referral') || rowText.includes('account number') || rowText.includes('ifsc'))
                            ) {
                                bHeaderRowIdx = r;
                                break;
                            }
                        }

                        if (bHeaderRowIdx === -1) {
                            for (let r = 0; r < Math.min(rawBankGrid.length, 10); r++) {
                                const row = rawBankGrid[r] || [];
                                const rowText = row.map((c) => String(c || '').toLowerCase().trim()).join(' ');
                                if (rowText.includes('referral') && rowText.includes('account number')) {
                                    bHeaderRowIdx = r;
                                    break;
                                }
                            }
                        }

                        if (bHeaderRowIdx === -1) bHeaderRowIdx = 3;

                        const bHeaders = (rawBankGrid[bHeaderRowIdx] || []).map((h) =>
                            String(h || '').toLowerCase().replace(/[*_()]/g, ' ').replace(/\s+/g, ' ').trim()
                        );

                        const refIdx = bHeaders.findIndex(
                            (h) => h.includes('referral') || h.includes('employee id') || h === 'emp id' || h === 'id' || h.includes('document id') || h.includes('doc id') || h.includes('document name')
                        );
                        const acctNameIdx = bHeaders.findIndex(
                            (h) => h.includes('bank account name') || h.includes('account name')
                        );
                        const acctNoIdx = bHeaders.findIndex(
                            (h) => h.includes('account number') || h.includes('account no') || h === 'acct no'
                        );
                        const acctTypeIdx = bHeaders.findIndex((h) => h.includes('account type') || h === 'type');
                        const ifscIdx = bHeaders.findIndex((h) => h.includes('ifsc'));
                        const bankNameIdx = bHeaders.findIndex((h) => h.includes('bank name') || h === 'bank');
                        const branchIdx = bHeaders.findIndex((h) => h.includes('branch'));

                        if (refIdx !== -1) {
                            const bDataRows = rawBankGrid.slice(bHeaderRowIdx + 1);
                            bDataRows.forEach((bRow) => {
                                const refVal = String(bRow[refIdx] !== undefined && bRow[refIdx] !== null ? bRow[refIdx] : '').trim();
                                if (!refVal) return;
                                const acctNo = acctNoIdx !== -1 ? String(bRow[acctNoIdx] !== undefined && bRow[acctNoIdx] !== null ? bRow[acctNoIdx] : '').trim() : '';
                                const acctName = acctNameIdx !== -1 ? String(bRow[acctNameIdx] !== undefined && bRow[acctNameIdx] !== null ? bRow[acctNameIdx] : '').trim() : '';
                                const rawAcctType = acctTypeIdx !== -1 ? String(bRow[acctTypeIdx] !== undefined && bRow[acctTypeIdx] !== null ? bRow[acctTypeIdx] : '').trim() : '';
                                const acctType = rawAcctType || 'Salary Account';
                                const ifsc = ifscIdx !== -1 ? String(bRow[ifscIdx] !== undefined && bRow[ifscIdx] !== null ? bRow[ifscIdx] : '').trim() : '';
                                const bankName = bankNameIdx !== -1 ? String(bRow[bankNameIdx] !== undefined && bRow[bankNameIdx] !== null ? bRow[bankNameIdx] : '').trim() : '';
                                const branch = branchIdx !== -1 ? String(bRow[branchIdx] !== undefined && bRow[branchIdx] !== null ? bRow[branchIdx] : '').trim() : '';

                                bankMap[refVal.toLowerCase()] = {
                                    referral_no: refVal,
                                    bank_account_name: acctName || (acctNo ? `Salary Account - ${acctNo}` : 'Salary Account'),
                                    account_number: acctNo,
                                    account_type: acctType,
                                    ifsc_code: ifsc,
                                    bank_name: bankName,
                                    branch,
                                };
                            });
                        }
                    }
                }
                const uniqueIfscs = Array.from(
                    new Set(
                        Object.values(bankMap)
                            .filter((item: any) => item.ifsc_code && (!item.bank_name || !item.branch))
                            .map((item: any) => String(item.ifsc_code).trim().toUpperCase())
                            .filter((ifsc) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc))
                    )
                );

                if (uniqueIfscs.length > 0) {
                    const ifscDetailsMap: Record<string, { bank_name: string; branch: string }> = {};
                    await Promise.all(
                        uniqueIfscs.map(async (ifsc) => {
                            try {
                                const res = await getBankDetailsByIfsc(ifsc);
                                if (res?.success && res.data) {
                                    ifscDetailsMap[ifsc] = {
                                        bank_name: res.data.bank_name || '',
                                        branch: res.data.branch || '',
                                    };
                                }
                            } catch {
                                // Backend import will also attempt IFSC resolution
                            }
                        })
                    );

                    Object.values(bankMap).forEach((item: any) => {
                        const code = String(item.ifsc_code || '').trim().toUpperCase();
                        const resolved = ifscDetailsMap[code];
                        if (resolved) {
                            if (!item.bank_name && resolved.bank_name) {
                                item.bank_name = resolved.bank_name;
                            }
                            if (!item.branch && resolved.branch) {
                                item.branch = resolved.branch;
                            }
                        }
                    });
                }

                setParsedBankMap(bankMap);

                // Helper to detect category row above column headers
                const categoryRowIdx = headerRowIdx - 1;
                const categoryGrid = categoryRowIdx >= 0 ? rawGrid[categoryRowIdx] : [];

                const getCategoryForColumn = (colIdx: number): string => {
                    let cat = '';
                    if (categoryRowIdx >= 0 && worksheet['!merges']) {
                        const m = (worksheet['!merges'] as any[]).find(
                            (rng) => rng.s.r <= categoryRowIdx && rng.e.r >= categoryRowIdx && rng.s.c <= colIdx && rng.e.c >= colIdx
                        );
                        if (m) {
                            const val = rawGrid[m.s.r]?.[m.s.c];
                            if (val) cat = String(val).toLowerCase();
                        }
                    }
                    if (!cat && categoryGrid) {
                        for (let c = colIdx; c >= 0; c--) {
                            const val = String(categoryGrid[c] || '').toLowerCase().trim();
                            if (val) {
                                cat = val;
                                break;
                            }
                        }
                    }
                    return cat;
                };

                // Initialize automatic column mapping
                const initialMap: Record<number, string> = {};
                rawHeaders.forEach((rawH, idx) => {
                    const cleanH = rawH.toLowerCase().replace(/[*_()]/g, ' ').replace(/\s+/g, ' ').trim();
                    const parentCat = getCategoryForColumn(idx);

                    // 0. Skip Calculated summary columns if any
                    if (cleanH.includes('total earnings') || cleanH.includes('total deductions') || cleanH.includes('net salary')) {
                        initialMap[idx] = "Don't Import";
                        return;
                    }

                    // 1. If column is grouped under SALARY EARNINGS header
                    if (parentCat.includes('earnings') || parentCat.includes('salary earnings')) {
                        initialMap[idx] = `earning:${rawH.replace(/[*_]/g, '').trim()}`;
                        return;
                    }

                    // 2. If column is grouped under SALARY DEDUCTIONS header
                    if (parentCat.includes('deductions') || parentCat.includes('salary deductions')) {
                        initialMap[idx] = `deduction:${rawH.replace(/[*_]/g, '').trim()}`;
                        return;
                    }

                    // 3. Employee ID (Document Name) mapping
                    if (
                        cleanH.includes('employee id') ||
                        cleanH === 'id' ||
                        cleanH === 'emp id' ||
                        cleanH === 'emp code' ||
                        cleanH.includes('document id') ||
                        cleanH.includes('doc id') ||
                        cleanH.includes('document name')
                    ) {
                        initialMap[idx] = 'name';
                        return;
                    }

                    // 4. Employee Name mapping
                    if (
                        cleanH.includes('employee name') ||
                        cleanH === 'name' ||
                        cleanH === 'emp name'
                    ) {
                        initialMap[idx] = 'employee_name';
                        return;
                    }

                    // 5. Exact or prefix match with standard employee fields
                    const matchedStd = STANDARD_TARGET_FIELDS.find((f) => {
                        const cleanLabel = f.label.toLowerCase().replace(/[-*_()/]/g, ' ').replace(/\s+/g, ' ').trim();
                        const normH = cleanH.replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
                        return normH === f.value || normH === cleanLabel || normH.startsWith(f.value) || normH.startsWith(cleanLabel);
                    });

                    if (matchedStd) {
                        initialMap[idx] = matchedStd.value;
                        return;
                    }

                    // 6. Match against known salary components in the database
                    const matchedComp = knownSalaryComponents.find((sc) => {
                        const scName = (sc.component_name || sc.name || '').toLowerCase().trim();
                        return scName === cleanH || scName === rawH.toLowerCase().trim();
                    });

                    if (matchedComp) {
                        if (matchedComp.type === 'Deduction') {
                            initialMap[idx] = `deduction:${matchedComp.component_name || rawH}`;
                        } else {
                            initialMap[idx] = `earning:${matchedComp.component_name || rawH}`;
                        }
                        return;
                    }

                    // 7. Fuzzy checks for remaining standard employee fields
                    if (cleanH.includes('joining date') || cleanH.includes('doj') || cleanH === 'date of joining') {
                        initialMap[idx] = 'date_of_joining';
                    } else if (cleanH.includes('personal phone') || cleanH === 'phone' || cleanH === 'mobile') {
                        initialMap[idx] = 'phone';
                    } else if (cleanH.includes('office phone')) {
                        initialMap[idx] = 'office_phone_number';
                    } else if (cleanH.includes('birth') || cleanH === 'dob') {
                        initialMap[idx] = 'dob';
                    } else if (cleanH === 'gender' || cleanH === 'sex') {
                        initialMap[idx] = 'sex';
                    } else if (cleanH === 'ctc' || cleanH.includes('ctc')) {
                        initialMap[idx] = 'ctc';
                    } else if (cleanH === 'bus travel route' || cleanH === 'bus - travel route') {
                        initialMap[idx] = 'bus_travel_route';
                    } else if (cleanH === 'esi no' || cleanH === 'esi number') {
                        initialMap[idx] = 'esi_no';
                    } else if (cleanH === 'pf no' || cleanH === 'pf number') {
                        initialMap[idx] = 'pf_number';
                    } else if (
                        cleanH.includes('pf') || cleanH.includes('esi') || cleanH.includes('professional tax') ||
                        cleanH.includes('loan') || cleanH.includes('recovery') || cleanH.includes('insurance') ||
                        cleanH.includes('deduction')
                    ) {
                        initialMap[idx] = `deduction:${rawH.replace(/[*_]/g, '').trim()}`;
                    } else if (
                        cleanH.includes('basic') || cleanH === 'da' || cleanH === 'hra' ||
                        cleanH.includes('allowance') || cleanH.includes('bata') || cleanH.includes('overtime') ||
                        cleanH.includes('bonus') || cleanH.includes('salary') || cleanH.includes('earning')
                    ) {
                        initialMap[idx] = `earning:${rawH.replace(/[*_]/g, '').trim()}`;
                    } else {
                        initialMap[idx] = "Don't Import";
                    }
                });

                setColumnMapping(initialMap);
                setActiveStep(1);
            } catch (err: any) {
                console.error('Error reading Excel file:', err);
                setError(err.message || 'Failed to read Excel file');
            } finally {
                setLoading(false);
            }
        };

        reader.readAsArrayBuffer(file);
    };

    // ----------------------------------------------------
    // STEP 1: Map Columns -> STEP 2: Preview
    // ----------------------------------------------------
    const handleSaveMapping = () => {
        const mappedTargets = Object.values(columnMapping);
        const hasId = mappedTargets.includes('name') || mappedTargets.includes('employee_id');
        const hasName = mappedTargets.includes('employee_name');

        if (!hasId || !hasName) {
            setError('Please ensure Employee ID and Employee Name columns are mapped.');
            return;
        }

        setError('');

        // Transform rows
        const processedRows: any[] = [];

        sheetRows.forEach((row, rIdx) => {
            const empRecord: any = {
                _rowIndex: rIdx + 1,
                _errors: [] as string[],
                earnings: [] as any[],
                deductions: [] as any[],
                _rawRow: row,
            };

            Object.entries(columnMapping).forEach(([colIdxStr, targetField]) => {
                const colIdx = parseInt(colIdxStr, 10);
                if (targetField === "Don't Import" || targetField === '__skip__' || !targetField) return;

                let cellVal = row[colIdx];
                if (cellVal instanceof Date) {
                    const y = cellVal.getFullYear();
                    const m = String(cellVal.getMonth() + 1).padStart(2, '0');
                    const d = String(cellVal.getDate()).padStart(2, '0');
                    cellVal = `${y}-${m}-${d}`;
                } else {
                    cellVal = cellVal !== undefined && cellVal !== null ? String(cellVal).trim() : '';
                }

                if (targetField.startsWith('earning:')) {
                    const compName = targetField.replace('earning:', '');
                    const isValEntered = cellVal !== undefined && cellVal !== null && String(cellVal).trim() !== '';
                    if (isValEntered) {
                        const numVal = typeof cellVal === 'number' ? cellVal : parseFloat(String(cellVal).replace(/[^0-9.-]/g, ''));
                        const amt = isNaN(numVal) ? 0 : numVal;
                        empRecord.earnings.push({ component_name: compName, amount: amt });
                    }
                } else if (targetField.startsWith('deduction:')) {
                    const compName = targetField.replace('deduction:', '');
                    const isValEntered = cellVal !== undefined && cellVal !== null && String(cellVal).trim() !== '';
                    if (isValEntered) {
                        const numVal = typeof cellVal === 'number' ? cellVal : parseFloat(String(cellVal).replace(/[^0-9.-]/g, ''));
                        const amt = isNaN(numVal) ? 0 : numVal;
                        empRecord.deductions.push({ component_name: compName, amount: amt });
                    }
                } else if (targetField === 'phone' || targetField === 'office_phone_number') {
                    empRecord[targetField] = cleanPhoneField(cellVal);
                } else if (
                    targetField === 'aadhar_number' ||
                    targetField === 'pan_number' ||
                    targetField === 'uan_number' ||
                    targetField === 'esi_no' ||
                    targetField === 'pf_number'
                ) {
                    empRecord[targetField] = normalizeIdentityField(targetField, cellVal);
                } else {
                    empRecord[targetField] = cellVal;
                }
            });

            // Determine Employee Document ID (name)
            const empDocName = String(empRecord.name || empRecord.employee_id || '').trim();
            empRecord.name = empDocName;
            empRecord.employee_id = empDocName;

            // Match with Bank Account Details from secondary sheet (Referral No. == Employee ID / Document ID)
            const empIdKey = empDocName.toLowerCase();
            const matchedBank = parsedBankMap[empIdKey];
            if (matchedBank) {
                empRecord.bank_details = matchedBank;
                empRecord.account_number = matchedBank.account_number;
                empRecord.bank_account_name = matchedBank.bank_account_name;
                empRecord.bank_name = matchedBank.bank_name;
                empRecord.branch = matchedBank.branch;
                empRecord.ifsc_code = matchedBank.ifsc_code;
                empRecord.account_type = matchedBank.account_type || empRecord.bank_account || 'Salary Account';
                if (matchedBank.account_number) {
                    empRecord.bank_account = matchedBank.account_number;
                }
            }

            // Normalize master bank reference when matched
            const matchedMaster = matchMasterBankAccount(
                matchedBank,
                empRecord.bank_account,
                fieldOptions.bank_account
            );
            if (matchedMaster) {
                empRecord.bank_account = matchedMaster.name || matchedMaster.account_number;
                empRecord.account_number = matchedMaster.account_number || empRecord.account_number;
                empRecord.bank_account_name = matchedMaster.bank_account_name || empRecord.bank_account_name;
                empRecord.bank_name = matchedMaster.bank_name || empRecord.bank_name;
                empRecord.branch = matchedMaster.branch || empRecord.branch;
            }

            processedRows.push(empRecord);
        });

        const sheetCounts = collectSheetFieldCounts(processedRows);
        processedRows.forEach((empRecord) => {
            empRecord._errors = validateImportEmployeeRow(empRecord, sheetCounts, fieldOptions.bank_account, fieldOptions);
        });

        setPreviewRows(processedRows);
        setActiveStep(2);
    };

    // ----------------------------------------------------
    // Row Editing Handlers
    // ----------------------------------------------------
    const handleOpenEdit = (index: number) => {
        setEditingIndex(index);
        const clone = JSON.parse(JSON.stringify(previewRows[index]));
        if (clone.phone) clone.phone = cleanPhoneForDisplay(clone.phone);
        if (clone.office_phone_number) clone.office_phone_number = cleanPhoneForDisplay(clone.office_phone_number);
        setEditForm(clone);
    };

    const handleSaveEdit = () => {
        if (editingIndex === null || !editForm) return;

        const editDocName = String(editForm.name || editForm.employee_id || '').trim();
        editForm.name = editDocName;
        editForm.employee_id = editDocName;

        for (const pField of ['phone', 'office_phone_number'] as const) {
            if (editForm[pField]) {
                editForm[pField] = isDialCodeOnlyPhone(editForm[pField])
                    ? ''
                    : normalizePhoneForStorage(editForm[pField], 'IN');
            }
        }
        for (const idField of ['aadhar_number', 'pan_number', 'uan_number', 'esi_no', 'pf_number'] as const) {
            if (editForm[idField] !== undefined) {
                editForm[idField] = normalizeIdentityField(idField, editForm[idField]);
            }
        }

        // Re-validate Bank Account if provided
        const hasBankDetailsInEdit = Boolean(
            editForm.bank_details ||
            (editForm.bank_account && String(editForm.bank_account).trim() !== '') ||
            (editForm.account_number && String(editForm.account_number).trim() !== '')
        );

        if (hasBankDetailsInEdit) {
            const matchedMaster = matchMasterBankAccount(
                editForm.bank_details,
                editForm.bank_account,
                fieldOptions.bank_account
            );

            if (matchedMaster) {
                editForm.bank_account = matchedMaster.name || matchedMaster.account_number;
                editForm.account_number = matchedMaster.account_number || editForm.account_number;
                editForm.bank_account_name = matchedMaster.bank_account_name || editForm.bank_account_name;
            }
        }

        const candidateRows = previewRows.map((row, idx) => (idx === editingIndex ? { ...editForm } : row));
        const candidateSheetCounts = collectSheetFieldCounts(candidateRows);
        const editRowErrors = validateImportEmployeeRow(
            editForm,
            candidateSheetCounts,
            fieldOptions.bank_account,
            fieldOptions
        );

        if (editRowErrors.length > 0) {
            enqueueSnackbar(editRowErrors[0], { variant: 'error' });
            return;
        }

        setPreviewRows(
            candidateRows.map((row) => ({
                ...row,
                _errors: validateImportEmployeeRow(row, candidateSheetCounts, fieldOptions.bank_account, fieldOptions),
            }))
        );

        setEditingIndex(null);
        setEditForm(null);
        enqueueSnackbar('Employee record updated successfully', { variant: 'success' });
    };

    const handleAddEarningToEdit = (name: string, amtStr: string) => {
        if (!name.trim()) return;
        const amt = parseFloat(amtStr) || 0;
        setEditForm((prev: any) => ({
            ...prev,
            earnings: [...(prev.earnings || []), { component_name: name.trim(), amount: amt }],
        }));
    };

    const handleRemoveEarningFromEdit = (idx: number) => {
        setEditForm((prev: any) => ({
            ...prev,
            earnings: (prev.earnings || []).filter((_: any, i: number) => i !== idx),
        }));
    };

    const handleAddDeductionToEdit = (name: string, amtStr: string) => {
        if (!name.trim()) return;
        const amt = parseFloat(amtStr) || 0;
        setEditForm((prev: any) => ({
            ...prev,
            deductions: [...(prev.deductions || []), { component_name: name.trim(), amount: amt }],
        }));
    };

    const handleRemoveDeductionFromEdit = (idx: number) => {
        setEditForm((prev: any) => ({
            ...prev,
            deductions: (prev.deductions || []).filter((_: any, i: number) => i !== idx),
        }));
    };

    // ----------------------------------------------------
    // STEP 2: Preview -> STEP 3: Import
    // ----------------------------------------------------
    const handleStartImport = async () => {
        setLoading(true);
        setActiveStep(3);
        setProgress(10);

        try {
            const cleanRows = previewRows.map((r) => {
                const { _rowIndex, _errors, _rawRow, ...rest } = r;
                return rest;
            });

            setProgress(40);
            const bankList = Object.values(parsedBankMap);
            const res = await bulkImportEmployees(cleanRows, updateExisting, bankList);
            setProgress(100);
            setImportResult(res);

            if (res.created_count > 0 || res.updated_count > 0) {
                enqueueSnackbar(
                    `Import completed: ${res.created_count} created, ${res.updated_count} updated`,
                    { variant: 'success' }
                );
                onSuccess();
            } else {
                enqueueSnackbar('No employee records were imported.', { variant: 'warning' });
            }
        } catch (err: any) {
            console.error('Bulk import error:', err);
            setError(err.message || 'Import failed');
            setImportResult({
                success: false,
                total_records: previewRows.length,
                created_count: 0,
                updated_count: 0,
                error_count: previewRows.length,
                errors: [err.message || 'Import failed'],
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteRow = (idx: number) => {
        setColumnMapping({ ...columnMapping, [idx]: "Don't Import" });
        setHiddenIndices([...hiddenIndices, idx]);
    };

    const handleShowAll = () => {
        setHiddenIndices([]);
    };

    const handleDeletePreviewRow = (rowIndex: number) => {
        setPreviewRows((prev) => {
            const next = prev.filter((_, idx) => idx !== rowIndex);
            const sheetCounts = collectSheetFieldCounts(next);
            return next.map((row) => ({
                ...row,
                _errors: validateImportEmployeeRow(row, sheetCounts, fieldOptions.bank_account, fieldOptions),
            }));
        });
    };

    // ----------------------------------------------------
    // STEP RENDERERS (MATCHING ATTENDANCE IMPORT DIALOG)
    // ----------------------------------------------------

    // Step 0: Upload
    const renderUpload = (
        <Box sx={{ py: 4, display: 'flex', flexFlow: 'column', alignItems: 'center' }}>
            <Box
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                sx={{
                    p: 5,
                    width: '100%',
                    maxWidth: 400,
                    border: '2px dashed',
                    borderColor: isDragging ? 'primary.main' : 'divider',
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    bgcolor: isDragging ? 'action.hover' : 'background.neutral',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: (theme) => theme.transitions.create(['opacity', 'border-color', 'background-color']),
                    '&:hover': { opacity: 0.72 },
                    position: 'relative',
                    overflow: 'hidden',
                }}
                component="label"
            >
                <input
                    type="file"
                    ref={fileInputRef}
                    hidden
                    accept=".csv, .xlsx, .xls"
                    onChange={handleFileChange}
                />
                <Iconify
                    icon={"solar:cloud-upload-bold-duotone" as any}
                    width={64}
                    sx={{ mb: 2, color: 'primary.main', position: 'relative', zIndex: 1 }}
                />
                <Typography variant="h6" sx={{ position: 'relative', zIndex: 1 }}>
                    {file ? file.name : 'Select data file'}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', position: 'relative', zIndex: 1 }}>
                    Drop file here or click to browse
                </Typography>
            </Box>

            <Button
                size="small"
                color="primary"
                startIcon={<Iconify icon={"solar:download-bold-duotone" as any} />}
                onClick={() => setOpenTemplateDialog(true)}
                sx={{ mt: 2 }}
            >
                Download Sample Template
            </Button>
        </Box>
    );

    // Step 1: Mapping
    const renderMapping = (
        <Box>
            {hiddenIndices.length > 0 && (
                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button size="small" variant="text" onClick={handleShowAll} startIcon={<Iconify icon={"solar:eye-bold" as any} />}>
                        Show {hiddenIndices.length} skipped columns
                    </Button>
                </Box>
            )}

            <TableContainer sx={{ mt: 1, maxHeight: 400 }}>
                <Table stickyHeader size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>File Column</TableCell>
                            <TableCell>Employee Field</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {sheetHeaders
                            .filter((_, idx) => !hiddenIndices.includes(idx))
                            .map((header) => {
                                const actualIdx = sheetHeaders.indexOf(header);
                                const sampleVal = sheetRows[0]?.[actualIdx];

                                return (
                                    <TableRow key={actualIdx}>
                                        <TableCell>
                                            <Typography variant="subtitle2">{header || `Column ${actualIdx + 1}`}</Typography>
                                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                                Sample: {sampleVal !== undefined && sampleVal !== '' ? String(sampleVal).slice(0, 40) : 'N/A'}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <FormControl fullWidth size="small">
                                                    <Select
                                                        value={columnMapping[actualIdx] || "Don't Import"}
                                                        onChange={(e) =>
                                                            setColumnMapping({ ...columnMapping, [actualIdx]: e.target.value })
                                                        }
                                                    >
                                                        <MenuItem value="Don't Import">Don&apos;t Import</MenuItem>
                                                        <MenuItem disabled sx={{ fontWeight: 700, bgcolor: 'grey.100' }}>
                                                            ── STANDARD EMPLOYEE FIELDS ──
                                                        </MenuItem>
                                                        {STANDARD_TARGET_FIELDS.map((f) => (
                                                            <MenuItem key={f.value} value={f.value}>
                                                                {f.label}
                                                            </MenuItem>
                                                        ))}
                                                        <MenuItem disabled sx={{ fontWeight: 700, bgcolor: 'grey.100' }}>
                                                            ── SALARY COMPONENTS ──
                                                        </MenuItem>
                                                        <MenuItem value={`earning:${header.replace(/[*_]/g, '').trim()}`}>
                                                            [Earning] {header.replace(/[*_]/g, '').trim()}
                                                        </MenuItem>
                                                        <MenuItem value={`deduction:${header.replace(/[*_]/g, '').trim()}`}>
                                                            [Deduction] {header.replace(/[*_]/g, '').trim()}
                                                        </MenuItem>
                                                    </Select>
                                                </FormControl>
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                    onClick={() => handleDeleteRow(actualIdx)}
                                                >
                                                    <Iconify icon={"solar:trash-bin-trash-bold" as any} />
                                                </IconButton>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );

    const hasRowErrors = previewRows.some((r) => r._errors && r._errors.length > 0);

    // Step 2: Preview
    const renderPreview = (
        <Box sx={{ mt: 2 }}>
            {hasRowErrors && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    Some records have validation errors. Please edit or remove invalid rows before starting the import.
                </Alert>
            )}

            <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
                    Review parsed employees ({previewRows.length} records ready)
                </Typography>
                <FormControlLabel
                    control={
                        <Checkbox
                            checked={updateExisting}
                            onChange={(e) => setUpdateExisting(e.target.checked)}
                            size="small"
                        />
                    }
                    label={
                        <Typography variant="body2">
                            Update existing records if Employee ID exists
                        </Typography>
                    }
                />
            </Box>

            <TableContainer
                sx={{
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                    maxHeight: 450,
                    bgcolor: 'background.paper',
                    boxShadow: (theme) => theme.customShadows.dropdown,
                }}
            >
                <Table size="small" stickyHeader sx={{ borderCollapse: 'separate', borderSpacing: 0 }}>
                    <TableHead>
                        <TableRow>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                    width: 60,
                                    textAlign: 'center',
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    SNO
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Status
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Employee ID
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Employee Name
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Email
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Joining Date
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Department
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Designation
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Bank Account
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Earnings
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    whiteSpace: 'nowrap',
                                    bgcolor: 'background.neutral',
                                    borderRight: 1,
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    p: 1.5,
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Deductions
                                </Typography>
                            </TableCell>
                            <TableCell
                                sx={{
                                    bgcolor: 'background.neutral',
                                    borderBottom: 2,
                                    borderColor: 'divider',
                                    width: 90,
                                    p: 1.5,
                                    textAlign: 'center',
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 'bold',
                                        display: 'block',
                                        color: 'text.primary',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Action
                                </Typography>
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {previewRows.map((row, i) => {
                            const hasErrors = row._errors && row._errors.length > 0;
                            return (
                                <TableRow
                                    key={i}
                                    sx={{
                                        bgcolor: hasErrors ? 'error.lighter' : 'inherit',
                                        '&:hover': { bgcolor: hasErrors ? 'error.light' : 'action.hover' },
                                    }}
                                >
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            textAlign: 'center',
                                            color: 'text.secondary',
                                            fontWeight: 500,
                                        }}
                                    >
                                        {i + 1}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {hasErrors ? (
                                            <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                                                {row._errors.join(', ')}
                                            </Typography>
                                        ) : (
                                            <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
                                                Valid
                                            </Typography>
                                        )}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            fontWeight: 600,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {row.name || row.employee_id || '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {row.employee_name || '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {row.email || '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {row.date_of_joining || '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {row.department || '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {row.designation || '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            minWidth: 160,
                                        }}
                                    >
                                        {row.bank_details || row.account_number ? (
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {row.bank_details?.account_number || row.account_number || row.bank_account || '-'}
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                                                    {row.bank_details?.bank_name || row.bank_name
                                                        ? `${row.bank_details?.bank_name || row.bank_name}${row.bank_details?.branch || row.branch ? ` (${row.bank_details?.branch || row.branch})` : ''}`
                                                        : (row.bank_details?.bank_account_name || row.bank_account_name || row.bank_account || '')}
                                                </Typography>
                                            </Box>
                                        ) : (
                                            row.bank_account || '-'
                                        )}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            minWidth: 160,
                                        }}
                                    >
                                        {row.earnings?.length > 0 ? (
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {row.earnings.length} items (₹{row.earnings.reduce((s: number, it: any) => s + (it.amount || 0), 0)})
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', maxWidth: 220, whiteSpace: 'normal' }}>
                                                    {row.earnings.map((e: any) => `${e.component_name}: ₹${e.amount}`).join(', ')}
                                                </Typography>
                                            </Box>
                                        ) : '-'}
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            borderRight: 1,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            px: 1.5,
                                            py: 1,
                                            minWidth: 160,
                                        }}
                                    >
                                        {row.deductions?.length > 0 ? (
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {row.deductions.length} items (₹{row.deductions.reduce((s: number, it: any) => s + (it.amount || 0), 0)})
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', maxWidth: 220, whiteSpace: 'normal' }}>
                                                    {row.deductions.map((d: any) => `${d.component_name}: ₹${d.amount}`).join(', ')}
                                                </Typography>
                                            </Box>
                                        ) : '-'}
                                    </TableCell>
                                    <TableCell sx={{ borderBottom: 1, borderColor: 'divider', px: 1, py: 1, textAlign: 'center' }}>
                                        <Stack direction="row" spacing={0.5} justifyContent="center">
                                            <IconButton
                                                size="small"
                                                color="primary"
                                                onClick={() => handleOpenEdit(i)}
                                                title="Edit employee details"
                                            >
                                                <Iconify icon={"solar:pen-bold" as any} />
                                            </IconButton>
                                            <IconButton
                                                size="small"
                                                color="error"
                                                onClick={() => handleDeletePreviewRow(i)}
                                                title="Delete record"
                                            >
                                                <Iconify icon={"solar:trash-bin-trash-bold" as any} />
                                            </IconButton>
                                        </Stack>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );

    // Step 3: Import Status
    const renderImport = (
        <Box sx={{ py: 4 }}>
            <Stack spacing={3}>
                <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="subtitle1">Importing...</Typography>
                        <Typography variant="body2">{Math.round(progress)}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={progress} sx={{ height: 10, borderRadius: 5 }} />
                </Box>

                {importResult && (
                    <Box sx={{ p: 2, bgcolor: 'background.neutral', borderRadius: 1, display: 'flex', gap: 4 }}>
                        <Box>
                            <Typography variant="caption" display="block" color="text.secondary">Total</Typography>
                            <Typography variant="h6">{importResult.total_records}</Typography>
                        </Box>
                        <Box>
                            <Typography variant="caption" display="block" color="success.main">Success</Typography>
                            <Typography variant="h6" color="success.main">
                                {importResult.created_count + importResult.updated_count}
                            </Typography>
                        </Box>
                        <Box>
                            <Typography variant="caption" display="block" color="error.main">Failed</Typography>
                            <Typography variant="h6" color="error.main">{importResult.error_count}</Typography>
                        </Box>
                    </Box>
                )}

                {importResult?.errors && importResult.errors.length > 0 && (
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>Detailed Error Logs</Typography>
                        <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1, maxHeight: 300 }}>
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Row</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Message / Exception</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {importResult.errors.map((msg, i) => (
                                        <TableRow key={i}>
                                            <TableCell>{i + 1}</TableCell>
                                            <TableCell>
                                                <Iconify
                                                    icon={"solar:close-circle-bold" as any}
                                                    color="error.main"
                                                />
                                            </TableCell>
                                            <TableCell sx={{ fontSize: '0.75rem' }}>
                                                <Typography variant="caption" color="error" sx={{ whiteSpace: 'pre-wrap' }}>
                                                    {String(msg).replace(/\bSex\b/g, 'Gender')}
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>
                )}
            </Stack>
        </Box>
    );

    return (
        <>
            <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Import Employees
                    <IconButton onClick={handleClose} disabled={loading}>
                        <Iconify icon="mingcute:close-line" />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers sx={{ pb: 4 }}>
                    <Stepper activeStep={activeStep} sx={{ py: 2 }}>
                        {STEPS.map((label) => (
                            <Step key={label}>
                                <StepLabel>{label}</StepLabel>
                            </Step>
                        ))}
                    </Stepper>

                    {error && (
                        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>
                            {error}
                        </Alert>
                    )}

                    {activeStep === 0 && renderUpload}
                    {activeStep === 1 && renderMapping}
                    {activeStep === 2 && renderPreview}
                    {activeStep === 3 && renderImport}
                </DialogContent>

                <DialogActions sx={{ p: 2 }}>
                    {activeStep > 0 && activeStep < 3 && (
                        <Button variant="outlined" onClick={() => setActiveStep(activeStep - 1)} disabled={loading}>
                            Back
                        </Button>
                    )}

                    <Box sx={{ flexGrow: 1 }} />

                    {activeStep === 0 && (
                        <Button variant="contained" onClick={handleUpload} disabled={!file || loading}>
                            {loading ? 'Processing...' : 'Next: Mapping'}
                        </Button>
                    )}

                    {activeStep === 1 && (
                        <Button variant="contained" onClick={handleSaveMapping} disabled={loading}>
                            {loading ? 'Saving...' : 'Next: Preview'}
                        </Button>
                    )}

                    {activeStep === 2 && (
                        <Button
                            variant="contained"
                            onClick={handleStartImport}
                            disabled={loading || previewRows.length === 0 || hasRowErrors}
                            sx={{
                                bgcolor: COMMON_COLORS.emerald.main,
                                color: 'common.white',
                                '&:hover': { bgcolor: COMMON_COLORS.emerald.dark },
                                '&.Mui-disabled': {
                                    bgcolor: 'action.disabledBackground',
                                    color: 'action.disabled',
                                },
                            }}
                        >
                            Start Import
                        </Button>
                    )}

                    {activeStep === 3 && !loading && (
                        <Button variant="contained" onClick={handleClose}>
                            Finish
                        </Button>
                    )}
                </DialogActions>
            </Dialog>

            <EmployeeTemplateDialog
                open={openTemplateDialog}
                onClose={() => setOpenTemplateDialog(false)}
            />

            <DepartmentCreateDialog
                open={openDepartmentCreate}
                onClose={() => setOpenDepartmentCreate(false)}
                currentDepartmentName={departmentSearch}
                onCreate={(newDepartment) => {
                    setFieldOptions((prev) => ({
                        ...prev,
                        department: Array.from(new Set([...prev.department, newDepartment]))
                    }));
                    setEditForm((prev: any) => ({ ...prev, department: newDepartment }));
                    enqueueSnackbar('Department created successfully', { variant: 'success' });
                }}
            />

            <BloodGroupCreateDialog
                open={openBloodGroupCreate}
                onClose={() => setOpenBloodGroupCreate(false)}
                currentBloodGroupName={bloodGroupSearch}
                onCreate={async (newBloodGroup) => {
                    setFieldOptions((prev) => ({
                        ...prev,
                        blood_group: Array.from(new Set([...prev.blood_group, newBloodGroup]))
                    }));
                    setEditForm((prev: any) => ({ ...prev, blood_group: newBloodGroup }));
                    enqueueSnackbar('Blood Group created successfully', { variant: 'success' });
                }}
            />

            <QualificationCreateDialog
                open={openQualificationCreate}
                onClose={() => setOpenQualificationCreate(false)}
                currentQualificationName={qualificationSearch}
                onCreate={async (newQualification) => {
                    setFieldOptions((prev) => ({
                        ...prev,
                        qualification: Array.from(new Set([...prev.qualification, newQualification]))
                    }));
                    setEditForm((prev: any) => ({ ...prev, qualification: newQualification }));
                    enqueueSnackbar('Qualification created successfully', { variant: 'success' });
                }}
            />

            <DesignationCreateDialog
                open={openDesignationCreate}
                onClose={() => setOpenDesignationCreate(false)}
                currentDesignationName={designationSearch}
                defaultDepartment={editForm?.department}
                onCreate={async (newDesignation) => {
                    setFieldOptions((prev) => ({
                        ...prev,
                        designation: Array.from(new Set([...prev.designation, newDesignation]))
                    }));
                    setEditForm((prev: any) => ({ ...prev, designation: newDesignation }));
                    enqueueSnackbar('Designation created successfully', { variant: 'success' });
                }}
            />

            <EmployeeTypeCreateDialog
                open={openEmployeeTypeCreate}
                onClose={() => setOpenEmployeeTypeCreate(false)}
                currentTypeName={employeeTypeSearch}
                onCreate={async (newType) => {
                    setFieldOptions((prev) => ({
                        ...prev,
                        employee_type: Array.from(new Set([...prev.employee_type, newType]))
                    }));
                    setEditForm((prev: any) => ({ ...prev, employee_type: newType }));
                    enqueueSnackbar('Employee Type created successfully', { variant: 'success' });
                }}
            />

            <ShiftCreateDialog
                open={openShiftCreate}
                onClose={() => setOpenShiftCreate(false)}
                currentShiftName={shiftSearch}
                onCreate={async (newShift) => {
                    setFieldOptions((prev) => ({
                        ...prev,
                        shift: Array.from(new Set([...prev.shift, newShift]))
                    }));
                    setEditForm((prev: any) => ({ ...prev, shift: newShift }));
                    enqueueSnackbar('Shift created successfully', { variant: 'success' });
                }}
            />

            <BankAccountDialog
                open={openBankAccountCreate}
                onClose={() => setOpenBankAccountCreate(false)}
                onSuccess={async (newAccount?: any) => {
                    const accountName = typeof newAccount === 'object' && newAccount?.name
                        ? newAccount.name
                        : (typeof newAccount === 'string' ? newAccount : '');
                    if (accountName) {
                        setFieldOptions((prev) => ({
                            ...prev,
                            bank_account: [newAccount || { name: accountName, bank_account_name: accountName }, ...prev.bank_account]
                        }));
                        setEditForm((prev: any) => ({ ...prev, bank_account: accountName }));
                    }
                    enqueueSnackbar('Bank Account created successfully', { variant: 'success' });
                }}
            />

            {/* Edit Employee Dialog */}
            <Dialog open={editingIndex !== null} onClose={() => setEditingIndex(null)} fullWidth maxWidth="md">
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                    <Typography variant="h6">
                        Edit Employee Details {editForm?.employee_name ? `(${editForm.employee_name})` : ''}
                    </Typography>
                    <IconButton onClick={() => setEditingIndex(null)} size="small">
                        <Iconify icon="mingcute:close-line" />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers sx={{ pt: 2, pb: 3, maxHeight: '72vh' }}>
                    {editForm && (
                        <Stack spacing={3}>
                            {/* 1. Mandatory & Personal Details */}
                            <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary' }}>
                                    PERSONAL & CONTACT DETAILS
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                                    <TextField
                                        label="Employee ID *"
                                        size="small"
                                        value={editForm.name || editForm.employee_id || ''}
                                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value, employee_id: e.target.value })}
                                        error={!String(editForm.name || editForm.employee_id || '').trim()}
                                        helperText={!String(editForm.name || editForm.employee_id || '').trim() ? 'Required' : ''}
                                    />
                                    <TextField
                                        label="Employee Name *"
                                        size="small"
                                        value={editForm.employee_name || ''}
                                        onChange={(e) => setEditForm({ ...editForm, employee_name: e.target.value })}
                                        error={!editForm.employee_name?.trim()}
                                        helperText={!editForm.employee_name?.trim() ? 'Required' : ''}
                                    />
                                    <TextField
                                        label="Father/Husband Name"
                                        size="small"
                                        value={editForm.father_husband_name || ''}
                                        onChange={(e) => setEditForm({ ...editForm, father_husband_name: e.target.value })}
                                    />
                                    <TextField
                                        label="Email"
                                        size="small"
                                        value={editForm.email || ''}
                                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                    />
                                    <TextField
                                        label="Personal Email"
                                        size="small"
                                        value={editForm.personal_email || ''}
                                        onChange={(e) => setEditForm({ ...editForm, personal_email: e.target.value })}
                                    />
                                    <TextField
                                        label="Joining Date (YYYY-MM-DD)"
                                        size="small"
                                        value={editForm.date_of_joining || ''}
                                        onChange={(e) => setEditForm({ ...editForm, date_of_joining: e.target.value })}
                                    />
                                    <MuiTelInput
                                        label="Personal Phone"
                                        size="small"
                                        defaultCountry="IN"
                                        value={editForm.phone || ''}
                                        onChange={(newVal: string) => setEditForm({ ...editForm, phone: newVal })}
                                        error={!!validatePhoneNumber(editForm.phone, EMPLOYEE_IDENTITY_FIELD_LABELS.phone, { defaultCountry: 'IN' })}
                                        helperText={validatePhoneNumber(editForm.phone, EMPLOYEE_IDENTITY_FIELD_LABELS.phone, { defaultCountry: 'IN' }) || ''}
                                    />
                                    <MuiTelInput
                                        label="Office Phone"
                                        size="small"
                                        defaultCountry="IN"
                                        value={editForm.office_phone_number || ''}
                                        onChange={(newVal: string) => setEditForm({ ...editForm, office_phone_number: newVal })}
                                        error={!!validatePhoneNumber(editForm.office_phone_number, EMPLOYEE_IDENTITY_FIELD_LABELS.office_phone_number, { defaultCountry: 'IN' })}
                                        helperText={validatePhoneNumber(editForm.office_phone_number, EMPLOYEE_IDENTITY_FIELD_LABELS.office_phone_number, { defaultCountry: 'IN' }) || ''}
                                    />
                                    <TextField
                                        label="Aadhar Number"
                                        size="small"
                                        value={editForm.aadhar_number || ''}
                                        onChange={(e) => setEditForm({ ...editForm, aadhar_number: e.target.value })}
                                        error={!!validateIdentityFieldFormat('aadhar_number', editForm.aadhar_number)}
                                        helperText={validateIdentityFieldFormat('aadhar_number', editForm.aadhar_number) || ''}
                                    />
                                    <TextField
                                        label="Date of Birth"
                                        size="small"
                                        value={editForm.dob || ''}
                                        onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={GENDER_OPTIONS}
                                        value={editForm.sex || ''}
                                        onChange={(_, newValue) => {
                                            setEditForm((prev: any) => ({ ...prev, sex: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, sex: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Gender"
                                                size="small"
                                                placeholder="Select Gender"
                                                error={Boolean(editForm.sex?.trim() && !matchesMasterOption(editForm.sex, ALLOWED_GENDER_OPTIONS))}
                                                helperText={
                                                    editForm.sex?.trim() && !matchesMasterOption(editForm.sex, ALLOWED_GENDER_OPTIONS)
                                                        ? `Allowed: ${ALLOWED_GENDER_OPTIONS.join(', ')}`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.blood_group}
                                        value={editForm.blood_group || ''}
                                        filterOptions={getFilterOptionsWithCreate('Create Blood Group')}
                                        renderOption={renderOptionWithCreate('Create Blood Group')}
                                        getOptionLabel={getOptionLabelWithCreate}
                                        isOptionEqualToValue={isOptionEqualToValueWithCreate}
                                        onChange={(_, newValue: any) => {
                                            if (newValue?.isNew || newValue === 'Create Blood Group' || newValue?.name === 'Create Blood Group') {
                                                setOpenBloodGroupCreate(true);
                                                setBloodGroupSearch(newValue?.inputValue || '');
                                            } else {
                                                const val = typeof newValue === 'object' && newValue ? (newValue.name || newValue.blood_group || '') : (newValue || '');
                                                setEditForm((prev: any) => ({ ...prev, blood_group: val }));
                                            }
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, blood_group: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Blood Group"
                                                size="small"
                                                placeholder="Select Blood Group"
                                                error={Boolean(editForm.blood_group?.trim() && !matchesMasterOption(editForm.blood_group, fieldOptions.blood_group_master))}
                                                helperText={
                                                    editForm.blood_group?.trim() && !matchesMasterOption(editForm.blood_group, fieldOptions.blood_group_master)
                                                        ? `Blood Group '${editForm.blood_group.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={MARITAL_STATUS_OPTIONS}
                                        value={editForm.marital_status || ''}
                                        onChange={(_, newValue) => {
                                            setEditForm((prev: any) => ({ ...prev, marital_status: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, marital_status: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Marital Status"
                                                size="small"
                                                placeholder="Select Marital Status"
                                                error={Boolean(editForm.marital_status?.trim() && !matchesMasterOption(editForm.marital_status, ALLOWED_MARITAL_STATUS_OPTIONS))}
                                                helperText={
                                                    editForm.marital_status?.trim() && !matchesMasterOption(editForm.marital_status, ALLOWED_MARITAL_STATUS_OPTIONS)
                                                        ? `Allowed: ${ALLOWED_MARITAL_STATUS_OPTIONS.join(', ')}`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.qualification}
                                        value={editForm.qualification || ''}
                                        filterOptions={getFilterOptionsWithCreate('Create Qualification')}
                                        renderOption={renderOptionWithCreate('Create Qualification')}
                                        getOptionLabel={getOptionLabelWithCreate}
                                        isOptionEqualToValue={isOptionEqualToValueWithCreate}
                                        onChange={(_, newValue: any) => {
                                            if (newValue?.isNew || newValue === 'Create Qualification' || newValue?.name === 'Create Qualification') {
                                                setOpenQualificationCreate(true);
                                                setQualificationSearch(newValue?.inputValue || '');
                                            } else {
                                                const val = typeof newValue === 'object' && newValue ? (newValue.name || newValue.qualification || '') : (newValue || '');
                                                setEditForm((prev: any) => ({ ...prev, qualification: val }));
                                            }
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, qualification: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Qualification"
                                                size="small"
                                                placeholder="Select Qualification"
                                                error={Boolean(editForm.qualification?.trim() && !matchesMasterOption(editForm.qualification, fieldOptions.qualification))}
                                                helperText={
                                                    editForm.qualification?.trim() && !matchesMasterOption(editForm.qualification, fieldOptions.qualification)
                                                        ? `Qualification '${editForm.qualification.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <TextField
                                        label="Country"
                                        size="small"
                                        value={editForm.country || ''}
                                        onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                                    />
                                    <TextField
                                        label="State"
                                        size="small"
                                        value={editForm.state || ''}
                                        onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                                    />
                                    <TextField
                                        label="City"
                                        size="small"
                                        value={editForm.city || ''}
                                        onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                                    />
                                    <TextField
                                        label="Full Address"
                                        size="small"
                                        multiline
                                        rows={2}
                                        value={editForm.full_address || ''}
                                        onChange={(e) => setEditForm({ ...editForm, full_address: e.target.value })}
                                        sx={{ gridColumn: '1 / -1' }}
                                    />
                                </Box>
                            </Box>

                            <Divider />

                            {/* 2. Employment & Organization */}
                            <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary' }}>
                                    EMPLOYMENT DETAILS
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.department}
                                        value={editForm.department || ''}
                                        filterOptions={getFilterOptionsWithCreate('Create Department')}
                                        renderOption={renderOptionWithCreate('Create Department')}
                                        getOptionLabel={getOptionLabelWithCreate}
                                        isOptionEqualToValue={isOptionEqualToValueWithCreate}
                                        onChange={(_, newValue: any) => {
                                            if (newValue?.isNew || newValue === 'Create Department' || newValue?.name === 'Create Department') {
                                                setOpenDepartmentCreate(true);
                                                setDepartmentSearch(newValue?.inputValue || '');
                                            } else {
                                                const val = typeof newValue === 'object' && newValue ? (newValue.name || '') : (newValue || '');
                                                setEditForm((prev: any) => ({ ...prev, department: val }));
                                            }
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, department: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Department"
                                                size="small"
                                                placeholder="Select Department"
                                                error={Boolean(editForm.department?.trim() && !matchesMasterOption(editForm.department, fieldOptions.department))}
                                                helperText={
                                                    editForm.department?.trim() && !matchesMasterOption(editForm.department, fieldOptions.department)
                                                        ? `Department '${editForm.department.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.designation}
                                        value={editForm.designation || ''}
                                        filterOptions={getFilterOptionsWithCreate('Create Designation')}
                                        renderOption={renderOptionWithCreate('Create Designation')}
                                        getOptionLabel={getOptionLabelWithCreate}
                                        isOptionEqualToValue={isOptionEqualToValueWithCreate}
                                        onChange={(_, newValue: any) => {
                                            if (newValue?.isNew || newValue === 'Create Designation' || newValue?.name === 'Create Designation') {
                                                setOpenDesignationCreate(true);
                                                setDesignationSearch(newValue?.inputValue || '');
                                            } else {
                                                const val = typeof newValue === 'object' && newValue ? (newValue.name || newValue.designation_name || '') : (newValue || '');
                                                setEditForm((prev: any) => ({ ...prev, designation: val }));
                                            }
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, designation: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Designation"
                                                size="small"
                                                placeholder="Select Designation"
                                                error={Boolean(editForm.designation?.trim() && !matchesMasterOption(editForm.designation, fieldOptions.designation))}
                                                helperText={
                                                    editForm.designation?.trim() && !matchesMasterOption(editForm.designation, fieldOptions.designation)
                                                        ? `Designation '${editForm.designation.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="edit-employee-status-label">Status</InputLabel>
                                        <Select
                                            labelId="edit-employee-status-label"
                                            label="Status"
                                            value={editForm.status || 'Active'}
                                            onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                        >
                                            <MenuItem value="Active">Active</MenuItem>
                                            <MenuItem value="Inactive">Inactive</MenuItem>
                                            <MenuItem value="Left">Left</MenuItem>
                                        </Select>
                                    </FormControl>
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.employee_type}
                                        value={editForm.employee_type || ''}
                                        filterOptions={getFilterOptionsWithCreate('Create Employee Type')}
                                        renderOption={renderOptionWithCreate('Create Employee Type')}
                                        getOptionLabel={getOptionLabelWithCreate}
                                        isOptionEqualToValue={isOptionEqualToValueWithCreate}
                                        onChange={(_, newValue: any) => {
                                            if (newValue?.isNew || newValue === 'Create Employee Type' || newValue?.name === 'Create Employee Type') {
                                                setOpenEmployeeTypeCreate(true);
                                                setEmployeeTypeSearch(newValue?.inputValue || '');
                                            } else {
                                                const val = typeof newValue === 'object' && newValue ? (newValue.name || newValue.employee_type || '') : (newValue || '');
                                                setEditForm((prev: any) => ({ ...prev, employee_type: val }));
                                            }
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, employee_type: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                required
                                                label="Employee Type"
                                                size="small"
                                                placeholder="Select Employee Type"
                                                error={!editForm.employee_type?.trim() || !matchesMasterOption(editForm.employee_type, fieldOptions.employee_type)}
                                                helperText={
                                                    !editForm.employee_type?.trim()
                                                        ? 'Employee Type is required'
                                                        : (!matchesMasterOption(editForm.employee_type, fieldOptions.employee_type)
                                                            ? `Employee Type '${editForm.employee_type.trim()}' not found in Masters`
                                                            : '')
                                                }
                                                sx={{ '& .MuiFormLabel-asterisk': { color: 'red' } }}
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.skill}
                                        value={editForm.skill || ''}
                                        onChange={(_, newValue: any) => {
                                            setEditForm((prev: any) => ({ ...prev, skill: newValue || '', skill_level: '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, skill: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Skill"
                                                size="small"
                                                placeholder="Select Skill"
                                                error={Boolean(editForm.skill?.trim() && !matchesMasterOption(editForm.skill, fieldOptions.skill))}
                                                helperText={
                                                    editForm.skill?.trim() && !matchesMasterOption(editForm.skill, fieldOptions.skill)
                                                        ? `Skill '${editForm.skill.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    {(() => {
                                        const skillKey = String(editForm.skill || '').trim().toLowerCase();
                                        const levelOptions = skillKey && fieldOptions.skill_levels_by_skill[skillKey]
                                            ? fieldOptions.skill_levels_by_skill[skillKey]
                                            : fieldOptions.skill_level;
                                        const levelInvalid = Boolean(editForm.skill_level?.trim() && !matchesMasterOption(editForm.skill_level, levelOptions));
                                        return (
                                            <Autocomplete
                                                freeSolo
                                                forcePopupIcon
                                                size="small"
                                                options={levelOptions}
                                                value={editForm.skill_level || ''}
                                                onChange={(_, newValue: any) => {
                                                    setEditForm((prev: any) => ({ ...prev, skill_level: newValue || '' }));
                                                }}
                                                onInputChange={(_, newInputValue, reason) => {
                                                    if (reason === 'input' || reason === 'clear') {
                                                        setEditForm((prev: any) => ({ ...prev, skill_level: newInputValue || '' }));
                                                    }
                                                }}
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        label="Skill Level"
                                                        size="small"
                                                        placeholder="Select Skill Level"
                                                        error={levelInvalid}
                                                        helperText={levelInvalid ? `Skill Level '${editForm.skill_level.trim()}' not found in Masters` : ''}
                                                    />
                                                )}
                                            />
                                        );
                                    })()}
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.shift}
                                        value={editForm.shift || ''}
                                        filterOptions={getFilterOptionsWithCreate('Create Shift')}
                                        renderOption={renderOptionWithCreate('Create Shift')}
                                        getOptionLabel={getOptionLabelWithCreate}
                                        isOptionEqualToValue={isOptionEqualToValueWithCreate}
                                        onChange={(_, newValue: any) => {
                                            if (newValue?.isNew || newValue === 'Create Shift' || newValue?.name === 'Create Shift') {
                                                setOpenShiftCreate(true);
                                                setShiftSearch(newValue?.inputValue || '');
                                            } else {
                                                const val = typeof newValue === 'object' && newValue ? (newValue.name || newValue.shift_name || '') : (newValue || '');
                                                setEditForm((prev: any) => ({ ...prev, shift: val }));
                                            }
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, shift: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Shift"
                                                size="small"
                                                placeholder="Select Shift"
                                                error={Boolean(editForm.shift?.trim() && !matchesMasterOption(editForm.shift, fieldOptions.shift))}
                                                helperText={
                                                    editForm.shift?.trim() && !matchesMasterOption(editForm.shift, fieldOptions.shift)
                                                        ? `Shift '${editForm.shift.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={ALLOWED_PRODUCTION_TYPE_OPTIONS}
                                        value={editForm.production_type || ''}
                                        onChange={(_, newValue) => {
                                            setEditForm((prev: any) => ({ ...prev, production_type: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, production_type: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Production Type"
                                                size="small"
                                                placeholder="Select Production Type"
                                                error={Boolean(editForm.production_type?.trim() && !matchesMasterOption(editForm.production_type, ALLOWED_PRODUCTION_TYPE_OPTIONS))}
                                                helperText={
                                                    editForm.production_type?.trim() && !matchesMasterOption(editForm.production_type, ALLOWED_PRODUCTION_TYPE_OPTIONS)
                                                        ? 'Allowed: Production, Non Production'
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={ALLOWED_WEEKLY_OFF_OPTIONS}
                                        value={editForm.weekly_off || ''}
                                        onChange={(_, newValue) => {
                                            setEditForm((prev: any) => ({ ...prev, weekly_off: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, weekly_off: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Weekly Off"
                                                size="small"
                                                placeholder="Select Weekly Off"
                                                error={Boolean(editForm.weekly_off?.trim() && !matchesMasterOption(editForm.weekly_off, ALLOWED_WEEKLY_OFF_OPTIONS))}
                                                helperText={
                                                    editForm.weekly_off?.trim() && !matchesMasterOption(editForm.weekly_off, ALLOWED_WEEKLY_OFF_OPTIONS)
                                                        ? 'Allowed: Sunday to Saturday'
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.line_order}
                                        value={editForm.line_order || ''}
                                        onChange={(_, newValue: any) => {
                                            setEditForm((prev: any) => ({ ...prev, line_order: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, line_order: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Line Order"
                                                size="small"
                                                placeholder="Select Line Order"
                                                error={Boolean(editForm.line_order?.trim() && !matchesMasterOption(editForm.line_order, fieldOptions.line_order))}
                                                helperText={
                                                    editForm.line_order?.trim() && !matchesMasterOption(editForm.line_order, fieldOptions.line_order)
                                                        ? `Line Order '${editForm.line_order.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.line_status}
                                        value={editForm.line_status || ''}
                                        onChange={(_, newValue: any) => {
                                            setEditForm((prev: any) => ({ ...prev, line_status: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, line_status: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Line Status"
                                                size="small"
                                                placeholder="Select Line Status"
                                                error={Boolean(editForm.line_status?.trim() && !matchesMasterOption(editForm.line_status, fieldOptions.line_status))}
                                                helperText={
                                                    editForm.line_status?.trim() && !matchesMasterOption(editForm.line_status, fieldOptions.line_status)
                                                        ? `Line Status '${editForm.line_status.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.bus_travel_route}
                                        value={editForm.bus_travel_route || ''}
                                        onChange={(_, newValue: any) => {
                                            setEditForm((prev: any) => ({ ...prev, bus_travel_route: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, bus_travel_route: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Bus - Travel Route"
                                                size="small"
                                                placeholder="Select Bus Travel Route"
                                                error={Boolean(editForm.bus_travel_route?.trim() && !matchesMasterOption(editForm.bus_travel_route, fieldOptions.bus_travel_route))}
                                                helperText={
                                                    editForm.bus_travel_route?.trim() && !matchesMasterOption(editForm.bus_travel_route, fieldOptions.bus_travel_route)
                                                        ? `Bus Travel Route '${editForm.bus_travel_route.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    {(() => {
                                        const routeKey = String(editForm.bus_travel_route || '').trim().toLowerCase();
                                        const pointOptions = routeKey && fieldOptions.bus_route_points_by_route[routeKey]
                                            ? fieldOptions.bus_route_points_by_route[routeKey]
                                            : fieldOptions.bus_route_point;
                                        const pointInvalid = Boolean(editForm.bus_route_point?.trim() && !matchesMasterOption(editForm.bus_route_point, pointOptions));
                                        return (
                                            <Autocomplete
                                                freeSolo
                                                forcePopupIcon
                                                size="small"
                                                options={pointOptions}
                                                value={editForm.bus_route_point || ''}
                                                onChange={(_, newValue: any) => {
                                                    setEditForm((prev: any) => ({ ...prev, bus_route_point: newValue || '' }));
                                                }}
                                                onInputChange={(_, newInputValue, reason) => {
                                                    if (reason === 'input' || reason === 'clear') {
                                                        setEditForm((prev: any) => ({ ...prev, bus_route_point: newInputValue || '' }));
                                                    }
                                                }}
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        label="Bus Route Point"
                                                        size="small"
                                                        placeholder="Select Bus Route Point"
                                                        error={pointInvalid}
                                                        helperText={pointInvalid ? `Bus Route Point '${editForm.bus_route_point.trim()}' not found in Masters` : ''}
                                                    />
                                                )}
                                            />
                                        );
                                    })()}
                                    <Autocomplete
                                        freeSolo
                                        forcePopupIcon
                                        size="small"
                                        options={fieldOptions.user}
                                        value={editForm.user || ''}
                                        onChange={(_, newValue: any) => {
                                            setEditForm((prev: any) => ({ ...prev, user: newValue || '' }));
                                        }}
                                        onInputChange={(_, newInputValue, reason) => {
                                            if (reason === 'input' || reason === 'clear') {
                                                setEditForm((prev: any) => ({ ...prev, user: newInputValue || '' }));
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="User Login Email"
                                                size="small"
                                                placeholder="Select User Login Email"
                                                error={Boolean(editForm.user?.trim() && !matchesMasterOption(editForm.user, fieldOptions.user))}
                                                helperText={
                                                    editForm.user?.trim() && !matchesMasterOption(editForm.user, fieldOptions.user)
                                                        ? `User Login Email '${editForm.user.trim()}' not found in Masters`
                                                        : ''
                                                }
                                            />
                                        )}
                                    />
                                    <TextField
                                        label="Date of Leaving (YYYY-MM-DD)"
                                        size="small"
                                        value={editForm.date_of_leaving || ''}
                                        onChange={(e) => setEditForm({ ...editForm, date_of_leaving: e.target.value })}
                                    />
                                    <TextField
                                        label="Monthly CTC"
                                        size="small"
                                        type="number"
                                        value={editForm.ctc || ''}
                                        onChange={(e) => setEditForm({ ...editForm, ctc: e.target.value })}
                                    />
                                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                        <FormControlLabel
                                            control={
                                                <Checkbox
                                                    size="small"
                                                    checked={['1', 'true', 'yes'].includes(String(editForm.skip_probation || '').trim().toLowerCase())}
                                                    onChange={(e) => setEditForm({ ...editForm, skip_probation: e.target.checked ? 1 : 0 })}
                                                />
                                            }
                                            label={<Typography variant="body2">Skip Probation</Typography>}
                                        />
                                    </Box>
                                </Box>
                            </Box>

                            <Divider />

                            {/* 3. Financial & Bank */}
                            <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary' }}>
                                    FINANCIAL & BANK DETAILS
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                                    {(() => {
                                        const selectedAccount = fieldOptions.bank_account.find((opt: any) => {
                                            const optVal = typeof opt === 'string' ? opt : opt?.name;
                                            const optAcct = typeof opt === 'object' ? opt?.account_number : '';
                                            return optVal === editForm.bank_account || optAcct === editForm.bank_account;
                                        });

                                        return (
                                            <Autocomplete
                                                freeSolo
                                                forcePopupIcon
                                                size="small"
                                                options={fieldOptions.bank_account}
                                                value={selectedAccount || editForm.bank_account || ''}
                                                filterOptions={filterBankAccountOptions}
                                                onChange={(_, newValue: any) => {
                                                    if (newValue?.isNew || newValue === 'Create Bank Account' || newValue?.name === 'Create Bank Account' || newValue?.bank_account_name === 'Create Bank Account') {
                                                        setOpenBankAccountCreate(true);
                                                    } else {
                                                        const val = typeof newValue === 'object' && newValue ? (newValue.name || newValue.bank_account_name || '') : (newValue || '');
                                                        setEditForm((prev: any) => ({ ...prev, bank_account: val }));
                                                    }
                                                }}
                                                onInputChange={(_, newInputValue, reason) => {
                                                    if (reason === 'input' || reason === 'clear') {
                                                        setEditForm((prev: any) => ({ ...prev, bank_account: newInputValue || '' }));
                                                    }
                                                }}
                                                getOptionLabel={(option: any) => {
                                                    if (typeof option === 'string') return option;
                                                    if (option?.isNew) return option.inputValue || '';
                                                    if (option?.bank_account_name && option?.account_number) {
                                                        return `${option.bank_account_name} (${option.account_number})`;
                                                    }
                                                    if (option?.bank_account_name) return option.bank_account_name;
                                                    if (option?.name) return option.name;
                                                    return '';
                                                }}
                                                isOptionEqualToValue={(option: any, val: any) => {
                                                    const optVal = typeof option === 'string' ? option : option?.name;
                                                    const testVal = typeof val === 'string' ? val : val?.name;
                                                    return optVal === testVal;
                                                }}
                                                renderOption={(props, option: any) => {
                                                    const { key, ...otherProps } = props;
                                                    const isNew = option?.isNew || option === 'Create Bank Account' || option?.name === 'Create Bank Account';
                                                    const isObj = typeof option === 'object' && option !== null;
                                                    return (
                                                        <Box
                                                            key={key || (isNew ? 'create-bank' : (isObj ? option.name : option))}
                                                            component="li"
                                                            {...otherProps}
                                                            sx={{
                                                                typography: 'body2',
                                                                ...(isNew && {
                                                                    color: 'primary.main',
                                                                    fontWeight: 600,
                                                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                                                    borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                                                    mt: 0.5,
                                                                    py: 1.5,
                                                                    minHeight: '48px',
                                                                    '&:hover': {
                                                                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                                                    }
                                                                })
                                                            }}
                                                        >
                                                            {isNew ? (
                                                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Bank Account</Typography>
                                                                </Stack>
                                                            ) : (
                                                                <Stack spacing={0.25}>
                                                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                                        {isObj ? (option.bank_account_name || option.name) : option}
                                                                    </Typography>
                                                                    {isObj && option.account_number && (
                                                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                                                            Account: {option.account_number}
                                                                        </Typography>
                                                                    )}
                                                                </Stack>
                                                            )}
                                                        </Box>
                                                    );
                                                }}
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        label="Bank Account"
                                                        size="small"
                                                        placeholder="Select Bank Account"
                                                    />
                                                )}
                                            />
                                        );
                                    })()}
                                    <TextField
                                        label="PF Number"
                                        size="small"
                                        value={editForm.pf_number || ''}
                                        onChange={(e) => setEditForm({ ...editForm, pf_number: e.target.value })}
                                    />
                                    <TextField
                                        label="UAN Number"
                                        size="small"
                                        value={editForm.uan_number || ''}
                                        onChange={(e) => setEditForm({ ...editForm, uan_number: e.target.value })}
                                        error={!!validateIdentityFieldFormat('uan_number', editForm.uan_number)}
                                        helperText={validateIdentityFieldFormat('uan_number', editForm.uan_number) || ''}
                                    />
                                    <TextField
                                        label="ESI No"
                                        size="small"
                                        value={editForm.esi_no || ''}
                                        onChange={(e) => setEditForm({ ...editForm, esi_no: e.target.value })}
                                        error={!!validateIdentityFieldFormat('esi_no', editForm.esi_no)}
                                        helperText={validateIdentityFieldFormat('esi_no', editForm.esi_no) || ''}
                                    />
                                    <TextField
                                        label="PAN Number"
                                        size="small"
                                        inputProps={{ maxLength: 10 }}
                                        value={editForm.pan_number || ''}
                                        onChange={(e) => setEditForm({ ...editForm, pan_number: e.target.value.toUpperCase() })}
                                        error={!!validateIdentityFieldFormat('pan_number', editForm.pan_number)}
                                        helperText={validateIdentityFieldFormat('pan_number', editForm.pan_number) || ''}
                                    />
                                </Box>
                            </Box>

                            <Divider />

                            {/* 4. Salary Earnings */}
                            <Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'success.main' }}>
                                        EARNINGS COMPONENTS ({editForm.earnings?.length || 0})
                                    </Typography>
                                </Box>

                                <Stack spacing={1.5} sx={{ mb: 2 }}>
                                    {(editForm.earnings || []).length === 0 ? (
                                        <Typography variant="caption" color="text.secondary">
                                            No earnings components added
                                        </Typography>
                                    ) : (
                                        editForm.earnings.map((earn: any, eIdx: number) => (
                                            <Box
                                                key={eIdx}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 1.5,
                                                    p: 1,
                                                    border: '1px solid',
                                                    borderColor: 'divider',
                                                    borderRadius: 1,
                                                    bgcolor: 'background.paper',
                                                }}
                                            >
                                                <Typography variant="subtitle2" sx={{ minWidth: 160, flexGrow: 1 }}>
                                                    {earn.component_name}
                                                </Typography>
                                                <TextField
                                                    label="Amount (₹)"
                                                    size="small"
                                                    type="number"
                                                    value={earn.amount ?? ''}
                                                    onChange={(e) => {
                                                        const val = parseFloat(e.target.value) || 0;
                                                        const updatedEarnings = [...editForm.earnings];
                                                        updatedEarnings[eIdx] = { ...updatedEarnings[eIdx], amount: val };
                                                        setEditForm({ ...editForm, earnings: updatedEarnings });
                                                    }}
                                                    sx={{ width: 140 }}
                                                />
                                                <IconButton size="small" color="error" onClick={() => handleRemoveEarningFromEdit(eIdx)}>
                                                    <Iconify icon={"solar:trash-bin-trash-bold" as any} />
                                                </IconButton>
                                            </Box>
                                        ))
                                    )}
                                </Stack>

                                {/* Add new earning */}
                                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                                    <Autocomplete
                                        freeSolo
                                        size="small"
                                        options={knownSalaryComponents.filter((c) => c.type === 'Earning' || !c.type).map((c) => c.component_name || c.name)}
                                        value={newEarningName}
                                        onChange={(_, val) => setNewEarningName(val || '')}
                                        onInputChange={(_, val, reason) => {
                                            if (reason === 'input' || reason === 'clear') setNewEarningName(val || '');
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                placeholder="Component name (e.g. Basic Salary)"
                                                size="small"
                                            />
                                        )}
                                        sx={{ flexGrow: 1 }}
                                    />
                                    <TextField
                                        placeholder="Amount"
                                        size="small"
                                        type="number"
                                        value={newEarningAmount}
                                        onChange={(e) => setNewEarningAmount(e.target.value)}
                                        sx={{ width: 120 }}
                                    />
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => {
                                            handleAddEarningToEdit(newEarningName, newEarningAmount);
                                            setNewEarningName('');
                                            setNewEarningAmount('');
                                        }}
                                        disabled={!newEarningName.trim()}
                                    >
                                        Add
                                    </Button>
                                </Box>
                            </Box>

                            <Divider />

                            {/* 5. Salary Deductions */}
                            <Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'error.main' }}>
                                        DEDUCTIONS COMPONENTS ({editForm.deductions?.length || 0})
                                    </Typography>
                                </Box>

                                <Stack spacing={1.5} sx={{ mb: 2 }}>
                                    {(editForm.deductions || []).length === 0 ? (
                                        <Typography variant="caption" color="text.secondary">
                                            No deductions components added
                                        </Typography>
                                    ) : (
                                        editForm.deductions.map((ded: any, dIdx: number) => (
                                            <Box
                                                key={dIdx}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 1.5,
                                                    p: 1,
                                                    border: '1px solid',
                                                    borderColor: 'divider',
                                                    borderRadius: 1,
                                                    bgcolor: 'background.paper',
                                                }}
                                            >
                                                <Typography variant="subtitle2" sx={{ minWidth: 160, flexGrow: 1 }}>
                                                    {ded.component_name}
                                                </Typography>
                                                <TextField
                                                    label="Amount (₹)"
                                                    size="small"
                                                    type="number"
                                                    value={ded.amount ?? ''}
                                                    onChange={(e) => {
                                                        const val = parseFloat(e.target.value) || 0;
                                                        const updatedDeductions = [...editForm.deductions];
                                                        updatedDeductions[dIdx] = { ...updatedDeductions[dIdx], amount: val };
                                                        setEditForm({ ...editForm, deductions: updatedDeductions });
                                                    }}
                                                    sx={{ width: 140 }}
                                                />
                                                <IconButton size="small" color="error" onClick={() => handleRemoveDeductionFromEdit(dIdx)}>
                                                    <Iconify icon={"solar:trash-bin-trash-bold" as any} />
                                                </IconButton>
                                            </Box>
                                        ))
                                    )}
                                </Stack>

                                {/* Add new deduction */}
                                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                                    <Autocomplete
                                        freeSolo
                                        size="small"
                                        options={knownSalaryComponents.filter((c) => c.type === 'Deduction').map((c) => c.component_name || c.name)}
                                        value={newDeductionName}
                                        onChange={(_, val) => setNewDeductionName(val || '')}
                                        onInputChange={(_, val, reason) => {
                                            if (reason === 'input' || reason === 'clear') setNewDeductionName(val || '');
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                placeholder="Deduction name (e.g. PF)"
                                                size="small"
                                            />
                                        )}
                                        sx={{ flexGrow: 1 }}
                                    />
                                    <TextField
                                        placeholder="Amount"
                                        size="small"
                                        type="number"
                                        value={newDeductionAmount}
                                        onChange={(e) => setNewDeductionAmount(e.target.value)}
                                        sx={{ width: 120 }}
                                    />
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => {
                                            handleAddDeductionToEdit(newDeductionName, newDeductionAmount);
                                            setNewDeductionName('');
                                            setNewDeductionAmount('');
                                        }}
                                        disabled={!newDeductionName.trim()}
                                    >
                                        Add
                                    </Button>
                                </Box>
                            </Box>
                        </Stack>
                    )}
                </DialogContent>

                <DialogActions sx={{ p: 2 }}>
                    {(() => {
                        let hasEditErrors = false;
                        if (editForm && editingIndex !== null) {
                            const normalizedEdit = {
                                ...editForm,
                                phone: editForm.phone && isDialCodeOnlyPhone(editForm.phone) ? '' : editForm.phone,
                                office_phone_number:
                                    editForm.office_phone_number && isDialCodeOnlyPhone(editForm.office_phone_number)
                                        ? ''
                                        : editForm.office_phone_number,
                            };
                            const candidateRows = previewRows.map((row, idx) =>
                                idx === editingIndex ? normalizedEdit : row
                            );
                            const candidateCounts = collectSheetFieldCounts(candidateRows);
                            hasEditErrors =
                                validateImportEmployeeRow(
                                    normalizedEdit,
                                    candidateCounts,
                                    fieldOptions.bank_account,
                                    fieldOptions
                                ).length > 0;
                        }
                        return (
                            <Button
                                variant="contained"
                                onClick={handleSaveEdit}
                                disabled={hasEditErrors}
                                sx={{
                                    bgcolor: COMMON_COLORS.emerald.main,
                                    color: 'common.white',
                                    '&:hover': { bgcolor: COMMON_COLORS.emerald.dark },
                                }}
                            >
                                Save Changes
                            </Button>
                        );
                    })()}
                </DialogActions>
            </Dialog>
        </>
    );
}
