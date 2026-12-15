import type { CardProps } from '@mui/material/Card';

import dayjs from 'dayjs';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import { alpha } from '@mui/material/styles';
import MenuItem from '@mui/material/MenuItem';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import FormControl from '@mui/material/FormControl';
import Autocomplete from '@mui/material/Autocomplete';
import TableContainer from '@mui/material/TableContainer';
import InputAdornment from '@mui/material/InputAdornment';
import TablePagination from '@mui/material/TablePagination';
import CircularProgress from '@mui/material/CircularProgress';

import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';

// ----------------------------------------------------------------------

type Props = CardProps & {
    title?: string;
    subheader?: string;
    tableData: any[];
    headLabel: { id: string; label: string }[];
    emptyMessage?: string;
    totalCount?: number;
    viewAllPath?: string;
    loading?: boolean;
    enableControls?: boolean;
};

export function HRDashboardTable({ title, subheader, tableData, headLabel, emptyMessage, totalCount, viewAllPath, loading, enableControls = false, ...other }: Props) {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(5);
    const [searchQuery, setSearchQuery] = useState('');
    const [deptFilter, setDeptFilter] = useState('all');
    const [sortBy, setSortBy] = useState<'days_desc' | 'days_asc' | 'id_asc' | 'id_desc' | 'name_asc'>('days_desc');

    const departmentOptions = useMemo(() => {
        if (!enableControls) return [];
        const depts = new Set<string>();
        tableData.forEach((row) => {
            if (row.department && row.department !== '-') {
                depts.add(String(row.department));
            }
        });
        return Array.from(depts).sort((a, b) => a.localeCompare(b));
    }, [enableControls, tableData]);

    const processedData = useMemo(() => {
        if (!enableControls) return tableData;
        const q = searchQuery.trim().toLowerCase();
        const filtered = tableData.filter((row) => {
            if (deptFilter !== 'all' && String(row.department || '') !== deptFilter) {
                return false;
            }
            if (!q) return true;
            return (
                String(row.employee_name || '').toLowerCase().includes(q) ||
                String(row.employee_id || '').toLowerCase().includes(q) ||
                String(row.department || '').toLowerCase().includes(q)
            );
        });

        return [...filtered].sort((a, b) => {
            if (sortBy === 'days_desc') {
                const diff = (Number(b.days_count) || 0) - (Number(a.days_count) || 0);
                return diff !== 0 ? diff : String(a.employee_name || '').localeCompare(String(b.employee_name || ''));
            }
            if (sortBy === 'days_asc') {
                const diff = (Number(a.days_count) || 0) - (Number(b.days_count) || 0);
                return diff !== 0 ? diff : String(a.employee_name || '').localeCompare(String(b.employee_name || ''));
            }
            if (sortBy === 'id_asc') {
                return String(a.employee_id || '').localeCompare(String(b.employee_id || ''), undefined, { numeric: true });
            }
            if (sortBy === 'id_desc') {
                return String(b.employee_id || '').localeCompare(String(a.employee_id || ''), undefined, { numeric: true });
            }
            return String(a.employee_name || '').localeCompare(String(b.employee_name || ''));
        });
    }, [enableControls, tableData, searchQuery, deptFilter, sortBy]);

    const handleExportExcel = async () => {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Continuous Absent');
        const exportCols = headLabel.filter((h) => h.id !== 'index');
        sheet.columns = [
            { header: 'S.No', key: 'sno', width: 8 },
            ...exportCols.map((h) => ({ header: h.label, key: h.id, width: h.id === 'employee_name' ? 28 : 18 })),
        ];
        sheet.getRow(1).eachCell((cell) => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF10B981' } };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
        });
        processedData.forEach((row, idx) => {
            const rowObj: Record<string, any> = { sno: idx + 1 };
            exportCols.forEach((h) => {
                rowObj[h.id] = row[h.id] ?? '-';
            });
            sheet.addRow(rowObj);
        });
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(new Blob([buffer]), `Continuous_Absent_${dayjs().format('YYYY-MM-DD')}.xlsx`);
    };

    const handleChangePage = (event: unknown, newPage: number) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    const isFiltered = searchQuery.trim() !== '' || deptFilter !== 'all' || sortBy !== 'days_desc';

    const handleResetFilters = () => {
        setSearchQuery('');
        setDeptFilter('all');
        setSortBy('days_desc');
        setPage(0);
    };

    const paginatedData = processedData.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

    return (
        <Card {...other}>
            {enableControls ? (
                <Box
                    sx={{
                        p: 2.5,
                        m: 2,
                        mb: 2,
                        borderRadius: 2,
                        background: 'linear-gradient(135deg, #f0f7ff 0%, #f7fbff 55%, #edf5ff 100%)',
                        border: '1px solid rgba(59, 130, 246, 0.14)',
                    }}
                >
                    {/* Top Row: Icon, Title + Count Pill, Subtitle & Reset */}
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                        justifyContent="space-between"
                        spacing={2}
                        sx={{ mb: 2 }}
                    >
                        <Stack direction="row" spacing={1.75} alignItems="center">
                            <Box>
                                <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                                        {title}
                                    </Typography>
                                    {totalCount !== undefined && (
                                        <Chip
                                            label={processedData.length}
                                            size="small"
                                            sx={{
                                                height: 22,
                                                fontWeight: 700,
                                                fontSize: '0.75rem',
                                                bgcolor: '#ef4444',
                                                color: '#fff',
                                            }}
                                        />
                                    )}
                                </Stack>
                                {subheader && (
                                    <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                                        {subheader}
                                    </Typography>
                                )}
                            </Box>
                        </Stack>

                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Iconify icon={"solar:restart-bold" as any} width={16} />}
                            onClick={handleResetFilters}
                            disabled={!isFiltered}
                            sx={{
                                px: 1.75,
                                py: 0.75,
                                borderRadius: 1.5,
                                fontWeight: 600,
                                bgcolor: '#ecfdf5',
                                borderColor: '#bbf7d0',
                                color: '#15803d',
                                '&:hover': {
                                    bgcolor: '#dcfce7',
                                    borderColor: '#86efac',
                                },
                                '&.Mui-disabled': {
                                    bgcolor: 'rgba(255,255,255,0.6)',
                                    borderColor: 'divider',
                                },
                            }}
                        >
                            Reset
                        </Button>
                    </Stack>

                    {/* Bottom Row: Grouped White Pill (Search | Dept Autocomplete | Sort) + Export Excel */}
                    <Stack
                        direction={{ xs: 'column', md: 'row' }}
                        alignItems={{ xs: 'stretch', md: 'center' }}
                        justifyContent="space-between"
                        spacing={1.5}
                    >
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            alignItems={{ xs: 'stretch', sm: 'center' }}
                            divider={<Divider orientation="vertical" flexItem sx={{ borderColor: '#e2e8f0' }} />}
                            sx={{
                                bgcolor: '#fff',
                                borderRadius: 1.5,
                                border: '1px solid #e2e8f0',
                                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                                px: 1.25,
                                py: 0.5,
                                flexGrow: 1,
                            }}
                        >
                            <TextField
                                size="small"
                                variant="standard"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setPage(0);
                                }}
                                placeholder="Search by name, Employee ID..."
                                sx={{ flexGrow: 1, minWidth: 190, px: 0.5 }}
                                InputProps={{
                                    disableUnderline: true,
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <Iconify icon="eva:search-fill" width={17} sx={{ color: 'text.disabled' }} />
                                        </InputAdornment>
                                    ),
                                    sx: { fontSize: '0.875rem', py: 0.25 },
                                }}
                            />

                            <Autocomplete
                                size="small"
                                disableClearable
                                options={['All Departments', ...departmentOptions]}
                                value={deptFilter === 'all' ? 'All Departments' : deptFilter}
                                onChange={(_, newValue) => {
                                    setDeptFilter(!newValue || newValue === 'All Departments' ? 'all' : newValue);
                                    setPage(0);
                                }}
                                sx={{ minWidth: 205, px: 1 }}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        variant="standard"
                                        placeholder="All Departments"
                                        InputProps={{
                                            ...params.InputProps,
                                            disableUnderline: true,
                                            startAdornment: (
                                                <InputAdornment position="start" sx={{ mr: 0.5 }}>
                                                    <Iconify icon={"ic:round-filter-list" as any} width={17} sx={{ color: 'text.secondary' }} />
                                                </InputAdornment>
                                            ),
                                            sx: { fontSize: '0.875rem', fontWeight: 500, py: 0.25 },
                                        }}
                                    />
                                )}
                            />

                            <FormControl size="small" variant="standard" sx={{ minWidth: 235, px: 1, display: 'flex', justifyContent: 'center' }}>
                                <Select
                                    disableUnderline
                                    value={sortBy}
                                    onChange={(e) => {
                                        setSortBy(e.target.value as any);
                                        setPage(0);
                                    }}
                                    sx={{
                                        fontSize: '0.875rem',
                                        fontWeight: 500,
                                        '& .MuiSelect-select': {
                                            py: 0.5,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            textAlign: 'center',
                                        },
                                    }}
                                >
                                    <MenuItem value="days_desc">Sort: Highest Absent Days First</MenuItem>
                                    <MenuItem value="days_asc">Sort: Lowest Absent Days First</MenuItem>
                                    <MenuItem value="id_asc">Sort: Employee ID: A to Z</MenuItem>
                                    <MenuItem value="id_desc">Sort: Employee ID: Z to A</MenuItem>
                                    <MenuItem value="name_asc">Sort: Name: A to Z</MenuItem>
                                </Select>
                            </FormControl>
                        </Stack>

                        <Button
                            variant="contained"
                            startIcon={<Iconify icon={"vscode-icons:file-type-excel" as any} width={17} />}
                            onClick={handleExportExcel}
                            disabled={processedData.length === 0}
                            sx={{
                                px: 2.25,
                                py: 1,
                                borderRadius: 1.5,
                                fontWeight: 700,
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                color: '#fff',
                                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
                                flexShrink: 0,
                                '&:hover': {
                                    background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                    boxShadow: '0 6px 16px rgba(16, 185, 129, 0.36)',
                                },
                            }}
                        >
                            Export Excel
                        </Button>
                    </Stack>
                </Box>
            ) : (
                <CardHeader
                    title={
                        <Stack direction="row" alignItems="center" spacing={1}>
                            <Typography variant="h6">{title}</Typography>
                            {totalCount !== undefined && (
                                <Chip label={totalCount} size="small" color="error" />
                            )}
                        </Stack>
                    }
                    subheader={subheader}
                    action={
                        viewAllPath && (
                            <Button
                                component={RouterLink}
                                href={viewAllPath}
                                size="small"
                                color="inherit"
                                endIcon={<Iconify icon="eva:arrow-ios-forward-fill" width={18} sx={{ ml: -0.5 }} />}
                            >
                                View all
                            </Button>
                        )
                    }
                    sx={{ mb: 3 }}
                />
            )}

            <TableContainer sx={{ overflow: 'unset' }}>
                <Scrollbar>
                    <Table sx={{ minWidth: 400 }}>
                        <TableHead>
                            <TableRow>
                                {headLabel.map((headCell) => (
                                    <TableCell key={headCell.id}>{headCell.label}</TableCell>
                                ))}
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={headLabel.length} align="center" sx={{ py: 3 }}>
                                        <CircularProgress />
                                    </TableCell>
                                </TableRow>
                            ) : paginatedData.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={headLabel.length} align="center" sx={{ py: 3 }}>
                                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                                            {emptyMessage || 'No data found'}
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedData.map((row: any, index) => (
                                    <TableRow key={index}  sx={{'& td, & th': { borderBottom: (t) => `1px solid ${t.palette.divider}` },'&:last-child td, &:last-child th': { borderBottom: 0 }}}>
                                        {headLabel.map((headCell) => (
                                            <TableCell key={headCell.id} sx={{ whiteSpace: 'nowrap' }}>
                                                {headCell.id === 'index' ? (
                                                    <Box
                                                        sx={{
                                                            width: 28,
                                                            height: 28,
                                                            display: 'flex',
                                                            borderRadius: '50%',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                                            color: 'primary.main',
                                                            typography: 'subtitle2',
                                                            fontWeight: 800,
                                                            border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.16)}`,
                                                            transition: (theme) => theme.transitions.create(['all'], { duration: theme.transitions.duration.shorter }),
                                                            '&:hover': {
                                                                bgcolor: 'primary.main',
                                                                color: 'primary.contrastText',
                                                                transform: 'scale(1.1)',
                                                            },
                                                        }}
                                                    >
                                                        {page * rowsPerPage + index + 1}
                                                    </Box>
                                                ) : (
                                                    <Typography 
                                                        variant="body2" 
                                                        noWrap 
                                                        sx={{ 
                                                            maxWidth: headCell.id === 'subject' || headCell.id === 'employee_name' ? 250 : 150,
                                                            display: 'block'
                                                        }}
                                                    >
                                                        {row[headCell.id]}
                                                    </Typography>
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </Scrollbar>
            </TableContainer>

            {processedData.length > 0 && (
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25]}
                    component="div"
                    count={processedData.length}
                    rowsPerPage={rowsPerPage}
                    page={page}
                    onPageChange={handleChangePage}
                    onRowsPerPageChange={handleChangeRowsPerPage}
                />
            )}
        </Card>
    );
}
