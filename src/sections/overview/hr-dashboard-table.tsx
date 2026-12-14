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

    const paginatedData = processedData.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

    return (
        <Card {...other}>
            <CardHeader 
                title={
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography variant="h6">{title}</Typography>
                        {totalCount !== undefined && (
                            <Chip label={enableControls ? processedData.length : totalCount} size="small" color="error" />
                        )}
                    </Stack>
                } 
                subheader={subheader} 
                action={
                    enableControls ? (
                        <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            startIcon={<Iconify icon={"vscode-icons:file-type-excel" as any} width={16} />}
                            onClick={handleExportExcel}
                            disabled={processedData.length === 0}
                            sx={{ fontWeight: 600 }}
                        >
                            Export Excel
                        </Button>
                    ) : viewAllPath ? (
                        <Button
                            component={RouterLink}
                            href={viewAllPath}
                            size="small"
                            color="inherit"
                            endIcon={<Iconify icon="eva:arrow-ios-forward-fill" width={18} sx={{ ml: -0.5 }} />}
                        >
                            View all
                        </Button>
                    ) : null
                }
                sx={{ mb: enableControls ? 2 : 3 }} 
            />

            {enableControls && (
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    alignItems={{ xs: 'stretch', sm: 'center' }}
                    sx={{ px: 3, pb: 2 }}
                >
                    <TextField
                        size="small"
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setPage(0);
                        }}
                        placeholder="Search by name, Employee ID, department..."
                        sx={{ flexGrow: 1, minWidth: 220 }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <Iconify icon="eva:search-fill" width={18} sx={{ color: 'text.disabled' }} />
                                </InputAdornment>
                            ),
                        }}
                    />
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <Select
                            value={deptFilter}
                            onChange={(e) => {
                                setDeptFilter(e.target.value);
                                setPage(0);
                            }}
                        >
                            <MenuItem value="all">All Departments</MenuItem>
                            {departmentOptions.map((dept) => (
                                <MenuItem key={dept} value={dept}>
                                    {dept}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 230 }}>
                        <Select
                            value={sortBy}
                            onChange={(e) => {
                                setSortBy(e.target.value as any);
                                setPage(0);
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
