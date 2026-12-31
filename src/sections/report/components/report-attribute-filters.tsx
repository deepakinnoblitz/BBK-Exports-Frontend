import dayjs from 'dayjs';
import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FormControl from '@mui/material/FormControl';
import Autocomplete from '@mui/material/Autocomplete';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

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

// ----------------------------------------------------------------------

export type TimeFilterOperator = '' | '<' | '>' | '<=' | '>=' | 'between';

export interface TimeFilterValue {
  operator: TimeFilterOperator;
  time: string | null;
  toTime?: string | null;
}

export const DEFAULT_TIME_FILTER: TimeFilterValue = {
  operator: '',
  time: null,
  toTime: null,
};

export function isTimeFilterActive(f?: TimeFilterValue | null): boolean {
  if (!f || !f.operator) return false;
  if (f.operator === 'between') return Boolean(f.time && f.toTime);
  return Boolean(f.time);
}

interface TimeFilterControlProps {
  label: string;
  value: TimeFilterValue;
  onChange: (next: TimeFilterValue) => void;
  size?: 'small' | 'medium';
  compact?: boolean;
}

export function TimeFilterControl({
  label,
  value,
  onChange,
  size = 'small',
  compact = false,
}: TimeFilterControlProps) {
  const parseT = (t?: string | null) => {
    if (!t) return null;
    const d = dayjs(`2000-01-01 ${t}`);
    return d.isValid() ? d : null;
  };

  return (
    <Stack spacing={1}>
      {!compact && (
        <Typography variant="subtitle2" sx={{ color: 'text.primary', fontWeight: 600 }}>
          {label}
        </Typography>
      )}
      <Stack direction={compact ? 'row' : 'column'} spacing={1} alignItems={compact ? 'center' : 'stretch'}>
        <FormControl fullWidth size={size} sx={compact ? { minWidth: 145 } : undefined}>
          <Select
            value={value.operator}
            onChange={(e) => {
              const op = e.target.value as TimeFilterOperator;
              onChange({
                operator: op,
                time: op ? value.time : null,
                toTime: op === 'between' ? value.toTime || null : null,
              });
            }}
            displayEmpty
            sx={{
              borderRadius: 1.5,
              bgcolor: compact ? 'background.paper' : 'background.neutral',
            }}
          >
            <MenuItem value="">{compact ? `${label}: All` : 'All'}</MenuItem>
            <MenuItem value="<">Before (&lt;)</MenuItem>
            <MenuItem value=">">After (&gt;)</MenuItem>
            <MenuItem value="<=">At or Before (&le;)</MenuItem>
            <MenuItem value=">=">At or After (&ge;)</MenuItem>
            <MenuItem value="between">Between</MenuItem>
          </Select>
        </FormControl>

        {value.operator && (
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <Stack
              direction={{ xs: 'column', sm: value.operator === 'between' ? 'row' : 'column' }}
              spacing={1}
              sx={{ width: '100%' }}
            >
              <TimePicker
                label={value.operator === 'between' ? 'From' : label}
                views={['hours', 'minutes', 'seconds']}
                timeSteps={{ hours: 1, minutes: 1, seconds: 1 }}
                format="hh:mm:ss A"
                value={parseT(value.time)}
                onChange={(nv) =>
                  onChange({
                    ...value,
                    time: nv && nv.isValid() ? nv.format('HH:mm:ss') : null,
                  })
                }
                slotProps={{
                  textField: {
                    fullWidth: true,
                    size,
                    sx: {
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 1.5,
                        bgcolor: compact ? 'background.paper' : 'background.neutral',
                      },
                    },
                  },
                }}
              />
              {value.operator === 'between' && (
                <TimePicker
                  label="To"
                  views={['hours', 'minutes', 'seconds']}
                  timeSteps={{ hours: 1, minutes: 1, seconds: 1 }}
                  format="hh:mm:ss A"
                  value={parseT(value.toTime)}
                  onChange={(nv) =>
                    onChange({
                      ...value,
                      toTime: nv && nv.isValid() ? nv.format('HH:mm:ss') : null,
                    })
                  }
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      size,
                      sx: {
                        '& .MuiOutlinedInput-root': {
                          borderRadius: 1.5,
                          bgcolor: compact ? 'background.paper' : 'background.neutral',
                        },
                      },
                    },
                  }}
                />
              )}
            </Stack>
          </LocalizationProvider>
        )}
      </Stack>
    </Stack>
  );
}
