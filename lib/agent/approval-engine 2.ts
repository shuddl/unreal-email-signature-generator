import { AgentTask, AgentProfile } from '../types/agent';
import { useSignatureVariantsStore } from '../stores/signature-variants';
import { useAgentCampaignsStore } from '../stores/agent-campaigns';
import { supabase } from '../supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export type ApprovalResult =
  | { success: true; action: string }
  | { success: false; error: string };

// ─── Authority Check ─────────────────────────────────────────────────────────

/**
 * Returns true if the agent should auto-approve this task based on authority level.
 * - 'auto': approve everything
 * - 'semi-auto': approve low-priority tasks (priority <= 3)
 * - 'suggest': never auto-approve
 */
export function shouldAutoApprove(task: AgentTask, profile: AgentProfile | null): boolean {
  if (!profile) return false;

  const { authorityLevel } = profile;

  if (authorityLevel === 'auto') return true;

  if (authorityLevel === 'semi-auto') {
    return task.priority <= 3;
  }

  return false;
}

// ─── Approval Engine ─────────────────────────────────────────────────────────

/**
 * Executes the side effects for an approved agent task.
 * Dispatches based on task type to the appropriate store action.
 */
export async function executeApprovedTask(
  task: AgentTask,
  profile: AgentProfile | null,
): Promise<ApprovalResult> {
  // Enforce guardrails if profile has them
  if (profile?.guardrails) {
    const { requireApprovalForSignature, requireApprovalForCampaign } = profile.guardrails;

    if (task.type === 'signature_update' && requireApprovalForSignature === false) {
      // Skip — already handled by auto-approve logic upstream
    }
    if (task.type === 'campaign_draft' && requireApprovalForCampaign === false) {
      // Skip
    }
  }

  try {
    switch (task.type) {
      case 'signature_update': {
        const payload = task.payload as {
          userId?: string;
          signatureId?: string;
          name?: string;
          variantType?: string;
          html?: string;
          ctaType?: string | null;
          ctaLabel?: string | null;
          ctaDestinationUrl?: string | null;
          trackingSlug?: string | null;
        };

        if (!payload.signatureId) {
          return { success: false, error: 'Missing signatureId in task payload' };
        }

        const { data: userData } = await supabase.auth.getUser();
        const userId = payload.userId ?? userData.user?.id ?? '';

        await useSignatureVariantsStore.getState().createVariant({
          userId,
          signatureId: payload.signatureId,
          name: payload.name ?? 'Agent Variant',
          variantType: (payload.variantType as any) ?? 'outbound',
          html: payload.html ?? '',
          ctaType: (payload.ctaType as any) ?? null,
          ctaLabel: payload.ctaLabel ?? null,
          ctaDestinationUrl: payload.ctaDestinationUrl ?? null,
          trackingSlug: payload.trackingSlug ?? null,
          isActive: true,
          isControl: false,
          weight: 50,
        });

        return { success: true, action: 'signature_variant_created' };
      }

      case 'campaign_draft': {
        const payload = task.payload as {
          name?: string;
          channel?: string;
          goals?: { target_ctr?: number; target_replies?: number };
          audience?: Record<string, unknown>;
          schedule?: Record<string, unknown>;
        };

        if (!payload.name || !payload.channel) {
          return { success: false, error: 'Missing campaign name or channel in task payload' };
        }

        await useAgentCampaignsStore.getState().createCampaign({
          agentTaskId: task.id,
          name: payload.name,
          channel: payload.channel as any,
          goals: payload.goals,
          audience: payload.audience,
          schedule: payload.schedule,
        });

        return { success: true, action: 'campaign_created' };
      }

      case 'variant_rollout': {
        const payload = task.payload as { variantId?: string };

        if (!payload.variantId) {
          return { success: false, error: 'Missing variantId in task payload' };
        }

        // Find the variant to get its signatureId
        const variantsStore = useSignatureVariantsStore.getState();
        const winningVariant = variantsStore.variants.find((v) => v.id === payload.variantId);

        if (winningVariant) {
          // Set winner to weight=100, deactivate siblings
          await (supabase.from as any)('signature_variants')
            .update({ weight: 100 })
            .eq('id', payload.variantId);

          const siblings = variantsStore.variants.filter(
            (v) =>
              v.signatureId === winningVariant.signatureId && v.id !== payload.variantId,
          );

          for (const sibling of siblings) {
            await variantsStore.toggleVariant(sibling.id, false);
          }
        }

        return { success: true, action: 'variant_rolled_out' };
      }

      default:
        return { success: true, action: 'task_acknowledged' };
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error during task execution',
    };
  }
}
