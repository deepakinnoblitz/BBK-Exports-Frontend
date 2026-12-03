import type { SkillLevelItem } from 'src/api/masters';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';

import { COMMON_COLORS } from 'src/theme';
import { createSkill } from 'src/api/masters';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

type Props = {
    open: boolean;
    onClose: () => void;
    onCreate: (newSkill: string) => void;
    currentSkillName?: string;
};

export function SkillCreateDialog({ open, onClose, onCreate, currentSkillName = '' }: Props) {
    const [skillName, setSkillName] = useState(currentSkillName);
    const [description, setDescription] = useState('');
    const [levels, setLevels] = useState<SkillLevelItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [levelError, setLevelError] = useState(false);
    const [levelErrorMessage, setLevelErrorMessage] = useState('');

    useEffect(() => {
        if (open) {
            setSkillName(currentSkillName);
            setDescription('');
            setLevels([]);
            setError('');
            setLevelError(false);
            setLevelErrorMessage('');
        }
    }, [open, currentSkillName]);

    const handleSubmit = async () => {
        if (!skillName.trim()) {
            setError('Skill Name is required');
            return;
        }

        const hasEmptyLevel = levels.some((l) => !l.level_name.trim());
        if (hasEmptyLevel) {
            setLevelError(true);
            setLevelErrorMessage('Level Name is required for all skill levels');
            return;
        }

        const trimmedLevelNames = levels.map((l) => l.level_name.trim().toLowerCase());
        if (new Set(trimmedLevelNames).size !== trimmedLevelNames.length) {
            setLevelError(true);
            setLevelErrorMessage('Duplicate Level Names are not allowed');
            return;
        }

        try {
            setLoading(true);
            setError('');
            setLevelError(false);
            setLevelErrorMessage('');
            const cleanedLevels = levels.map((l) => ({
                level_name: l.level_name.trim(),
                description: (l.description || '').trim(),
            }));
            const res = await createSkill({
                skill_name: skillName.trim(),
                description: description.trim() || undefined,
                is_active: 1,
                levels: cleanedLevels,
            });
            const createdName = res?.name || skillName.trim();
            onCreate(createdName);
            onClose();
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Failed to create skill');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="h6">New Skill</Typography>
                </Box>
                <Iconify
                    icon="mingcute:close-line"
                    onClick={onClose}
                    sx={{ cursor: 'pointer', color: 'text.disabled' }}
                />
            </DialogTitle>

            <DialogContent dividers>
                <Box sx={{ py: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <TextField
                        required
                        fullWidth
                        label="Skill Name"
                        placeholder="e.g. Skilled, Semi Skilled, Unskilled"
                        value={skillName}
                        onChange={(e) => {
                            setSkillName(e.target.value);
                            if (error) setError('');
                        }}
                        error={!!error}
                        helperText={error}
                        disabled={loading}
                        InputLabelProps={{ shrink: true }}
                        sx={{ '& .MuiFormLabel-asterisk': { color: 'red' } }}
                    />

                    <TextField
                        fullWidth
                        multiline
                        rows={2}
                        label="Description"
                        placeholder="Optional description of skill or qualifications..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={loading}
                        InputLabelProps={{ shrink: true }}
                    />

                    <Divider />

                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                Skill Levels (e.g. S1, S2, S3)
                            </Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<Iconify icon="mingcute:add-line" />}
                                onClick={() => setLevels((prev) => [...prev, { level_name: '', description: '' }])}
                                disabled={loading}
                            >
                                Add Level
                            </Button>
                        </Box>

                        {levels.length === 0 ? (
                            <Typography variant="caption" color="text.secondary">
                                No levels added yet. Click &quot;Add Level&quot; to add S1, S2, S3, etc.
                            </Typography>
                        ) : (
                            <Stack spacing={1.5}>
                                {levelError && levelErrorMessage && (
                                    <Typography variant="caption" color="error">
                                        {levelErrorMessage}
                                    </Typography>
                                )}
                                {levels.map((lvl, idx) => (
                                    <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                                        <TextField
                                            required
                                            size="small"
                                            label="Level Name"
                                            placeholder="e.g. S1"
                                            value={lvl.level_name}
                                            onChange={(e) => {
                                                setLevels((prev) =>
                                                    prev.map((item, i) => (i === idx ? { ...item, level_name: e.target.value } : item))
                                                );
                                                if (levelError) {
                                                    setLevelError(false);
                                                    setLevelErrorMessage('');
                                                }
                                            }}
                                            error={levelError && !lvl.level_name.trim()}
                                            helperText={levelError && !lvl.level_name.trim() ? 'Level Name is required' : ''}
                                            disabled={loading}
                                            sx={{ flex: 1, '& .MuiFormLabel-asterisk': { color: 'red' } }}
                                        />
                                        <TextField
                                            size="small"
                                            label="Description"
                                            placeholder="Optional"
                                            value={lvl.description || ''}
                                            onChange={(e) =>
                                                setLevels((prev) =>
                                                    prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                                                )
                                            }
                                            disabled={loading}
                                            sx={{ flex: 1.5 }}
                                        />
                                        <IconButton
                                            size="small"
                                            color="error"
                                            onClick={() => {
                                                setLevels((prev) => prev.filter((_, i) => i !== idx));
                                                if (levelError) {
                                                    setLevelError(false);
                                                    setLevelErrorMessage('');
                                                }
                                            }}
                                            disabled={loading}
                                            sx={{ mt: 0.5 }}
                                        >
                                            <Iconify icon="solar:trash-bin-trash-bold" />
                                        </IconButton>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Box>
                </Box>
            </DialogContent>

            <DialogActions sx={{ p: 2 }}>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : null}
                    sx={{ bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', '&:hover': { bgcolor: COMMON_COLORS.emerald.dark } }}
                >
                    Create
                </Button>
            </DialogActions>
        </Dialog>
    );
}
