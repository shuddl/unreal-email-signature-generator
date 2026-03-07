import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';

interface BriefSection {
  title: string;
  points: string[];
}

console.log('Daily Brief function booting up...');

serve(async (req) => {
  // This function is designed to be triggered by a cron job.
  // It will generate a daily brief for each user with an active agent.

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!}` },
        },
      }
    );

    // 1. Fetch all users who have an active agent profile.
    const { data: profiles, error: profileError } = await supabase
      .from('agent_profiles')
      .select('user_id, role_title');

    if (profileError) {
      throw profileError;
    }

    console.log(`Found ${profiles.length} active agent profiles.`);

    for (const profile of profiles) {
      const brief: BriefSection[] = [];
      const userId = profile.user_id;

      // 2. Fetch recent agent tasks for the user.
      // (Placeholder: Just get the last 5 tasks)
      const { data: tasks } = await supabase
        .from('agent_tasks')
        .select('title, status, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (tasks && tasks.length > 0) {
        brief.push({
          title: 'Recent Activity',
          points: tasks.map(
            (t) => `Task "${t.title}" is currently "${t.status}".`
          ),
        });
      }

      // 3. Fetch campaign performance summaries.
      // (This would come from an aggregation table, which we'll build in another step)
      // For now, this is a placeholder.
      brief.push({
        title: 'Campaign Performance',
        points: ['No campaign data available yet.'],
      });

      // 4. Fetch detected anomalies.
      // (This would also come from an analytics or events table).
      // Placeholder.
      brief.push({
        title: 'Anomalies Detected',
        points: ['No anomalies detected in the last 24 hours.'],
      });

      // 5. Create a new "brief" task for the user.
      const briefTitle = `Your Daily Brief for ${new Date().toLocaleDateString()}`;
      const briefDescription = brief
        .map((section) => `**${section.title}**\n- ${section.points.join('\n- ')}`)
        .join('\n\n');
      
      const { error: insertError } = await supabase.from('agent_tasks').insert({
        user_id: userId,
        type: 'brief',
        title: briefTitle,
        description: briefDescription,
        status: 'pending',
        priority: 10, // High priority so the user sees it
        payload: { sections: brief },
      });

      if (insertError) {
        console.error(`Failed to create brief for user ${userId}:`, insertError.message);
      } else {
        console.log(`Successfully created brief for user ${userId}.`);
      }
    }

    return new Response(JSON.stringify({ message: 'Daily briefs generated successfully.' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    console.error('Error generating daily briefs:', error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
