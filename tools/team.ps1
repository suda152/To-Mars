param([string]$DeepSeek='只回复 DS-OK-842',[string]$CodeBuddy='只回复 CB-OK-842')
$root=Split-Path $PSScriptRoot
$jobs=foreach($name in 'DeepSeek','CodeBuddy'){
  Start-ThreadJob -Name $name -ArgumentList $root,$name,$DeepSeek,$CodeBuddy -ScriptBlock {
    param($root,$name,$ds,$cb)
    $OutputEncoding=[Text.UTF8Encoding]::new($false)
    Set-Location "$root/tmp/team"
    if($name -eq 'DeepSeek'){
      $keyFile=Join-Path $env:USERPROFILE '.dsh/codex-team.dpapi'
      $key=[Environment]::GetEnvironmentVariable('DEEPSEEK_API_KEY','User')
      if(Test-Path $keyFile){
        $secure=Get-Content -LiteralPath $keyFile | ConvertTo-SecureString
        $key=[Net.NetworkCredential]::new('', $secure).Password
      }
      $start=[Diagnostics.ProcessStartInfo]::new($env:ComSpec,'/d /s /c ""D:\big fat fish\resources\runtime\cli\bin\dsh.cmd" headless --permission-mode read-only --approval-policy never -"')
      $start.WorkingDirectory=$PWD.Path
      $start.UseShellExecute=$false
      $start.RedirectStandardInput=$start.RedirectStandardOutput=$start.RedirectStandardError=$true
      $start.StandardInputEncoding=$start.StandardOutputEncoding=$OutputEncoding
      if($key){$start.Environment['DEEPSEEK_API_KEY']=$key}
      $p=[Diagnostics.Process]::Start($start)
      $out=$p.StandardOutput.ReadToEndAsync()
      $err=$p.StandardError.ReadToEndAsync()
      $p.StandardInput.WriteLine("不要使用工具。$ds")
      $p.StandardInput.Close()
      if(!$p.WaitForExit(120000)){$p.Kill($true);throw 'timeout'}
      if($p.ExitCode){throw ($err.Result -replace 'sk-[\w-]+','[redacted]')}
      $out.Result.Trim()
    }else{
      node "$root/tmp/codebuddy/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy" -p --tools '' --no-session-persistence --max-turns 1 $cb
    }
  }
}
foreach($j in $jobs){
  $result=Receive-Job $j -Wait -ErrorAction SilentlyContinue
  [pscustomobject]@{Client=$j.Name;Reply=if($j.State -eq 'Failed'){$j.JobStateInfo.Reason.Message}else{$result -join ' '}}
  Remove-Job $j
}

