'use client'

import { useEffect, useState } from 'react'
import {
  Archive,
  Check,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { calculateProjectIncomeUsd, formatUsd } from '@/lib/rpgLogic'
import type { TransactionRow, UserProjectRow } from '@/types/database'

interface ProjectsPanelProps {
  projects: UserProjectRow[]
  transactions: TransactionRow[]
  openFormNonce?: number
  onConsumeOpenFormNonce?: () => void
  onSaveProject: (payload: { id?: string; name: string; description: string }) => void
  onToggleArchiveProject: (project: UserProjectRow) => void
  onDeleteProject: (id: string) => void
  onRecordIncomeForProject: (project: UserProjectRow) => void
}

export default function ProjectsPanel({
  projects,
  transactions,
  openFormNonce = 0,
  onConsumeOpenFormNonce,
  onSaveProject,
  onToggleArchiveProject,
  onDeleteProject,
  onRecordIncomeForProject,
}: ProjectsPanelProps) {
  const [projectFormOpen, setProjectFormOpen] = useState(false)
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null)
  const [projName, setProjName] = useState('')
  const [projDesc, setProjDesc] = useState('')
  const [showArchivedProjects, setShowArchivedProjects] = useState(false)

  useEffect(() => {
    if (openFormNonce > 0) {
      setEditingProjectId(null)
      setProjName('')
      setProjDesc('')
      setProjectFormOpen(true)
      onConsumeOpenFormNonce?.()
    }
  }, [openFormNonce, onConsumeOpenFormNonce])

  const activeProjects = projects.filter((p) => p.status === 'active')
  const archivedProjects = projects.filter((p) => p.status === 'archived')
  const visibleProjects = showArchivedProjects ? projects : activeProjects

  const openNewProjectForm = () => {
    setEditingProjectId(null)
    setProjName('')
    setProjDesc('')
    setProjectFormOpen(true)
  }

  const openEditProjectForm = (project: UserProjectRow) => {
    setEditingProjectId(project.id)
    setProjName(project.name)
    setProjDesc(project.description ?? '')
    setProjectFormOpen(true)
  }

  const submitProjectForm = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = projName.trim()
    if (!cleanName) return
    onSaveProject({
      id: editingProjectId ?? undefined,
      name: cleanName,
      description: projDesc.trim(),
    })
    setProjectFormOpen(false)
    setEditingProjectId(null)
  }

  return (
    <section
      id="proyectos"
      data-testid="projects-panel"
      className="neu-panel scroll-mt-20 relative overflow-hidden rounded-2xl p-4 sm:p-5"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-purple-400 to-transparent opacity-80" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]">
            <FolderKanban className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                Proyectos
              </h2>
              <span
                className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                  activeProjects.length > 0
                    ? 'border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]'
                    : 'border-white/10 bg-white/[0.04] text-slate-400'
                }`}
              >
                {activeProjects.length > 0
                  ? `${activeProjects.length} ${activeProjects.length === 1 ? 'activo' : 'activos'}`
                  : 'Sin registrar'}
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-slate-400">
              Proyectos personales e ingresos efectivamente cobrados vinculados (sin valuaciones ficticias)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {archivedProjects.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchivedProjects((v) => !v)}
              className="font-mono-num cursor-pointer rounded-lg border border-white/10 bg-[#12151b] px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 hover:text-slate-200"
            >
              {showArchivedProjects
                ? 'Ocultar archivados'
                : `Ver archivados (${archivedProjects.length})`}
            </button>
          )}
          <button
            type="button"
            data-testid="new-project-btn"
            onClick={openNewProjectForm}
            className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo proyecto</span>
          </button>
        </div>
      </div>

      {projectFormOpen && (
        <form
          onSubmit={submitProjectForm}
          className="neu-inset mb-4 space-y-3 rounded-xl border border-[#00e5ff]/25 p-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#00e5ff]">
              {editingProjectId ? 'Editar proyecto' : 'Nuevo proyecto personalizado'}
            </span>
            <button
              type="button"
              onClick={() => setProjectFormOpen(false)}
              aria-label="Cerrar formulario de proyecto"
              className="cursor-pointer rounded p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              placeholder="Nombre del proyecto"
              aria-label="Nombre del proyecto"
              className="rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
            />
            <input
              type="text"
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="Descripción breve (opcional)"
              aria-label="Descripción del proyecto"
              className="rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!projName.trim()}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00e5ff]/60 bg-[#00e5ff]/15 px-3.5 py-1.5 text-xs font-bold text-[#00e5ff] transition hover:bg-[#00e5ff]/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Guardar proyecto</span>
            </button>
          </div>
        </form>
      )}

      {visibleProjects.length === 0 ? (
        <div className="neu-inset rounded-xl px-4 py-6 text-center">
          <p className="font-display text-sm font-semibold text-slate-200">
            Sin proyectos registrados
          </p>
          <p className="mt-1 font-mono-num text-[11px] text-slate-400">
            Agregá tus propios proyectos o actividades independientes para asociarles cobros reales
            y consultar lo efectivamente generado.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {visibleProjects.map((project) => {
            const generatedUsd = calculateProjectIncomeUsd(project.id, transactions)
            const isArchived = project.status === 'archived'
            return (
              <div
                key={project.id}
                className={`neu-inset flex flex-col justify-between gap-3 rounded-xl p-3.5 ${
                  isArchived ? 'opacity-65' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">
                          {project.name}
                        </span>
                        {isArchived && (
                          <span className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase text-slate-300">
                            Archivado
                          </span>
                        )}
                      </div>
                      {project.description && (
                        <p className="mt-0.5 text-xs text-slate-400">{project.description}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditProjectForm(project)}
                        title="Editar proyecto"
                        aria-label={`Editar proyecto ${project.name}`}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-white/10 hover:text-[#00e5ff]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleArchiveProject(project)}
                        title={isArchived ? 'Restaurar proyecto' : 'Archivar proyecto'}
                        aria-label={`${isArchived ? 'Restaurar' : 'Archivar'} proyecto ${project.name}`}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-white/10 hover:text-amber-300"
                      >
                        {isArchived ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        title="Eliminar proyecto"
                        aria-label={`Eliminar proyecto ${project.name}`}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-[#ff2e55]/15 hover:text-[#ff4d6d]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                  <div>
                    <div className="font-mono-num text-[10px] text-slate-500">
                      Ingresos cobrados
                    </div>
                    <div
                      className={`font-mono-num text-sm font-bold ${
                        generatedUsd > 0 ? 'text-[#00e5ff]' : 'text-slate-400'
                      }`}
                    >
                      {formatUsd(generatedUsd)}
                    </div>
                  </div>
                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => onRecordIncomeForProject(project)}
                      className="font-mono-num cursor-pointer rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/22"
                    >
                      + Registrar ingreso
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
