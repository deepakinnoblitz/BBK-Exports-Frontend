import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';

import { getDoctypeList } from 'src/api/leads';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

interface MultiSelectFilterProps {
  label: string;
  placeholder: string;
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
}

export function MultiSelectFilter({
  label,
  placeholder,
  options,
  value,
  onChange,
}: MultiSelectFilterProps) {
  return (
    <Autocomplete
      multiple
      disableCloseOnSelect
      limitTags={1}
      size="small"
      fullWidth
      sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
      options={options}
      value={value}
      onChange={(_, newValue) => onChange(newValue)}
      renderOption={(props, option, { selected: isSelected }) => (
        <li {...props} key={option}>
          <Typography variant="body2" sx={{ flexGrow: 1, fontWeight: isSelected ? 700 : 500 }}>
            {option}
          </Typography>
          {isSelected && (
            <Iconify
              icon={'solar:check-circle-bold' as any}
              width={18}
              sx={{ color: 'primary.main', ml: 1 }}
            />
          )}
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={value.length === 0 ? placeholder : undefined}
        />
      )}
    />
  );
}

// ----------------------------------------------------------------------

interface ReportAttributeFiltersProps {
  department?: string[];
  onDepartmentChange?: (next: string[]) => void;
  designation?: string[];
  onDesignationChange?: (next: string[]) => void;
  line?: string[];
  onLineChange?: (next: string[]) => void;
  employeeType?: string[];
  onEmployeeTypeChange?: (next: string[]) => void;
  showDepartment?: boolean;
  showDesignation?: boolean;
  showLine?: boolean;
  showEmployeeType?: boolean;
  extraContent?: React.ReactNode;
}

export function ReportAttributeFilters({
  department = [],
  onDepartmentChange,
  designation = [],
  onDesignationChange,
  line = [],
  onLineChange,
  employeeType = [],
  onEmployeeTypeChange,
  showDepartment = true,
  showDesignation = true,
  showLine = true,
  showEmployeeType = true,
  extraContent,
}: ReportAttributeFiltersProps) {
  const [departmentOptions, setDepartmentOptions] = useState<string[]>([]);
  const [designationOptions, setDesignationOptions] = useState<string[]>([]);
  const [lineOptions, setLineOptions] = useState<string[]>([]);
  const [employeeTypeOptions, setEmployeeTypeOptions] = useState<string[]>([]);

  useEffect(() => {
    getDoctypeList(
      'Employee',
      ['department', 'designation', 'line_order', 'employee_type'],
      {},
      2000
    )
      .then((list) => {
        const rows = list || [];
        setDepartmentOptions(
          Array.from(new Set(rows.map((r: any) => r.department).filter(Boolean))).sort() as string[]
        );
        setDesignationOptions(
          Array.from(new Set(rows.map((r: any) => r.designation).filter(Boolean))).sort() as string[]
        );
        setLineOptions(
          Array.from(new Set(rows.map((r: any) => r.line_order).filter(Boolean))).sort() as string[]
        );
        setEmployeeTypeOptions(
          Array.from(new Set(rows.map((r: any) => r.employee_type).filter(Boolean))).sort() as string[]
        );
      })
      .catch(console.error);
  }, []);

  const visibleCount =
    (showDepartment ? 1 : 0) +
    (showDesignation ? 1 : 0) +
    (showLine ? 1 : 0) +
    (showEmployeeType ? 1 : 0) +
    (extraContent ? 1 : 0);

  if (visibleCount === 0) return null;

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: {
          xs: 'repeat(1, 1fr)',
          sm: 'repeat(2, 1fr)',
          md: `repeat(${Math.min(visibleCount, 5)}, 1fr)`,
        },
      }}
    >
      {showDepartment && onDepartmentChange && (
        <MultiSelectFilter
          label="Department"
          placeholder="All Departments"
          options={departmentOptions}
          value={department}
          onChange={onDepartmentChange}
        />
      )}
      {showDesignation && onDesignationChange && (
        <MultiSelectFilter
          label="Designation"
          placeholder="All Designations"
          options={designationOptions}
          value={designation}
          onChange={onDesignationChange}
        />
      )}
      {showLine && onLineChange && (
        <MultiSelectFilter
          label="Line"
          placeholder="All Lines"
          options={lineOptions}
          value={line}
          onChange={onLineChange}
        />
      )}
      {showEmployeeType && onEmployeeTypeChange && (
        <MultiSelectFilter
          label="Employee Type"
          placeholder="All Employee Types"
          options={employeeTypeOptions}
          value={employeeType}
          onChange={onEmployeeTypeChange}
        />
      )}
      {extraContent}
    </Box>
  );
}
