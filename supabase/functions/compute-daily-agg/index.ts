import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';

console.log('Compute Daily Aggregations function booting up...');

serve(async (req) => {
  // This function is designed to be triggered by a cron job (e.g., daily or hourly).
  // It computes aggregate statistics from raw event data.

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

    // 1. Define the time range for aggregation (e.g., the previous day).
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    console.log(`Aggregating data for: ${yesterday.toISOString().slice(0, 10)}`);

    // 2. Fetch raw events from the specified time range.
    // Example: Aggregate signature clicks.
    const { data: clicks, error: fetchError } = await supabase
      .from('signature_clicks')
      .select('signature_id, variant_id, created_at')
      .gte('created_at', yesterday.toISOString())
      .lt('created_at', today.toISOString());

    if (fetchError) {
      throw fetchError;
    }

    if (!clicks || clicks.length === 0) {
      console.log('No new signature clicks to aggregate.');
      return new Response(JSON.stringify({ message: 'No new data to aggregate.' }), {
        headers: { 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    // 3. Perform aggregation.
    // In a real scenario, you might group by campaign, signature, variant, etc.
    const clicksBySignature = clicks.reduce((acc, click) => {
      const key = click.signature_id || 'unknown';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    console.log('Aggregated Clicks:', clicksBySignature);

    // 4. Upsert the aggregated data into a summary table.
    // This table would need to be created, e.g., 'daily_signature_stats'.
    // It might have columns like: day, signature_id, total_clicks.
    const upsertData = Object.entries(clicksBySignature).map(([signatureId, count]) => ({
      day: yesterday.toISOString().slice(0, 10),
      signature_id: signatureId,
      total_clicks: count,
    }));

    /*
    // Example of what the upsert would look like:
    const { error: upsertError } = await supabase
      .from('daily_signature_stats')
      .upsert(upsertData, { onConflict: 'day, signature_id' });

    if (upsertError) {
      throw upsertError;
    }
    */

    console.log(`Successfully processed ${clicks.length} events and aggregated them into ${upsertData.length} summary rows.`);

    return new Response(JSON.stringify({ message: 'Aggregation complete.' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    console.error('Error computing daily aggregations:', error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
